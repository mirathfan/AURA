import { logger } from "firebase-functions";
import { isPersonalStaging } from "../../shared/personalStaging";
import { isShoppingScopeOnly, parseStylistShoppingIntent } from "../../../../shared/stylistShopping";
import { missingReference } from "../../../../shared/auraReferences";
import { runFinancialAgent } from "./agentFinancial";
import { runWishlistAgent } from "./agentWishlist";
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { HttpsError } from "firebase-functions/v2/https";
import { classifyAuraStylingAgentIntent } from "./agentIntent";
import { runWardrobeAnalysisAgent } from "./agentWardrobeAnalysis";
import { runStylistShopping } from "./agentShopping";
import {
  buildAgentResponseNode,
  buildExplanationResponseNode,
  buildFeedbackResponseNode,
  classifyIntentNode,
  fallbackResponseNode,
  generateOutfitsNode,
  recordFeedbackNode,
  resolveRefinementContextNode,
  retrieveOutfitContextNode,
  retrieveStyleMemoryNode,
  type AuraAgentDeps,
} from "./agentNodes";
import { sanitizeAgentResponse } from "./agentResponse";
import type {
  AuraAgentNodeName,
  AuraStylingAgentDiagnostics,
  AuraStylingAgentMode,
  AuraStylingAgentRequest,
  AuraStylingAgentResponse,
  AuraStylingAgentState,
} from "./agentTypes";

const MAX_AGENT_STEPS = 10;
const LANGGRAPH_VERSION = "phase-5-langgraph-v1";
const INTERNAL_VERSION = "phase-5-internal-v1";

type AgentNode = (
  state: AuraStylingAgentState,
  deps: AuraAgentDeps
) => Promise<AuraStylingAgentState> | AuraStylingAgentState;

type AgentStateKey = Exclude<keyof AuraStylingAgentState, "uid" | "diagnostics">;

type AgentStateUpdate = Partial<AuraStylingAgentState>;

const AuraAgentStateAnnotation = Annotation.Root({
  uid: Annotation<string>(),
  request: Annotation<AuraStylingAgentRequest>(),
  intent: Annotation<AuraStylingAgentState["intent"]>(),
  input: Annotation<AuraStylingAgentState["input"]>(),
  context: Annotation<AuraStylingAgentState["context"]>(),
  styleMemory: Annotation<AuraStylingAgentState["styleMemory"]>(),
  outfits: Annotation<AuraStylingAgentState["outfits"]>(),
  validationErrors: Annotation<AuraStylingAgentState["validationErrors"]>(),
  validationWarnings: Annotation<AuraStylingAgentState["validationWarnings"]>(),
  repaired: Annotation<AuraStylingAgentState["repaired"]>(),
  stylistMessage: Annotation<AuraStylingAgentState["stylistMessage"]>(),
  feedbackResult: Annotation<AuraStylingAgentState["feedbackResult"]>(),
  response: Annotation<AuraStylingAgentState["response"]>(),
  diagnostics: Annotation<AuraStylingAgentDiagnostics>(),
});

export type AuraAgentGraphState = typeof AuraAgentStateAnnotation.State;

const NODE_REGISTRY: Record<AuraAgentNodeName, AgentNode> = {
  classify_intent: classifyIntentNode,
  retrieve_style_memory: retrieveStyleMemoryNode,
  retrieve_outfit_context: retrieveOutfitContextNode,
  generate_outfits: generateOutfitsNode,
  build_agent_response: buildAgentResponseNode,
  resolve_refinement_context: resolveRefinementContextNode,
  build_explanation_response: buildExplanationResponseNode,
  record_feedback: recordFeedbackNode,
  build_feedback_response: buildFeedbackResponseNode,
  fallback_response: fallbackResponseNode,
  update_style_profile: (state) => state,
};

const STATE_KEYS: AgentStateKey[] = [
  "request",
  "intent",
  "input",
  "context",
  "styleMemory",
  "outfits",
  "validationErrors",
  "validationWarnings",
  "repaired",
  "stylistMessage",
  "feedbackResult",
  "response",
];

function graphRunId(now = Date.now()): string {
  return `aura-agent-${now}-${Math.random().toString(36).slice(2, 8)}`;
}

function diagnostics(runner: AuraStylingAgentDiagnostics["runner"]): AuraStylingAgentDiagnostics {
  return {
    graphRunId: graphRunId(),
    runner,
    langGraphEnabled: runner === "langgraph",
    graphVersion: runner === "langgraph" ? LANGGRAPH_VERSION : INTERNAL_VERSION,
    maxSteps: MAX_AGENT_STEPS,
    mode: "unknown",
    steps: [],
    nodesExecuted: [],
    nodeTimings: [],
    warnings: [],
    errors: [],
  };
}

function errorMessage(error: unknown): string {
  const candidate = error as { message?: unknown };
  return typeof candidate?.message === "string" ? candidate.message : String(error);
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map((entry) => String(entry ?? "").trim()).filter(Boolean)
    : [];
}

function errorDetails(error: unknown): Record<string, unknown> {
  const details = error && typeof error === "object" ? (error as { details?: unknown }).details : undefined;
  return details && typeof details === "object" && !Array.isArray(details)
    ? details as Record<string, unknown>
    : {};
}

function selectedItemConstraintMessage(error: unknown): string | null {
  if (!(error instanceof HttpsError) || error.code !== "failed-precondition") return null;
  const details = errorDetails(error);
  const roleLabels: Record<string, string> = {top: "a top", bottom: "bottoms", footwear: "shoes", outerwear: "a layer", one_piece: "a one-piece outfit", accessory: "an accessory"};
  const missingRoles = [...new Set(stringList(details.missingRequiredRoles))].filter(role => Object.prototype.hasOwnProperty.call(roleLabels, role));
  if (missingRoles.length) {
    return `There are not enough ready pieces in your closet for a complete outfit yet. Add or finish processing ${missingRoles.map(role => roleLabels[role]).join(", ")}, then try again.`;
  }
  const unavailableRefinements = stringList(details.unavailableRefinements);
  if (unavailableRefinements.length) {
    return `I couldn't edit that look because I couldn't find ${unavailableRefinements.join(" or ")} in your ready closet items.`;
  }
  const missing = stringList(details.missingRequiredItemIds);
  const unavailable = stringList(details.unavailableRequiredItemIds);
  const incompatible = stringList(details.incompatibleRequiredItemIds);
  const failed = stringList(details.failedRequiredItemIds);
  const validationErrors = stringList(details.validationErrors);
  const combined = `${error.message} ${validationErrors.join(" ")}`;
  if (/only the requested role may change/.test(combined)) return "I couldn’t make that swap without changing another piece. Your earlier look is still available.";
  if (/requires a warm layer/.test(combined)) return "I couldn't put together the requested edit with a warm layer for the cold conditions.";
  if (/used explicitly avoided itemId/.test(combined)) return "I couldn't put together the edit with a replacement for the piece you asked me to swap.";
  if (/outfit occasion must match/.test(combined)) return "I couldn't make that edit while keeping the requested occasion.";
  if (!missing.length && !unavailable.length && !incompatible.length && !failed.length && !/required selected item|selected closet item/i.test(combined)) {
    return null;
  }
  if (missing.length || unavailable.length || incompatible.length || failed.length) {
    return "I can't use one of those selected closet items because it is missing, deleted, still processing, or missing category data. Pick another ready closet item and I can style it.";
  }
  return "I couldn't build a valid outfit that included the selected closet item, so I did not return a look that ignores it. Try another item or loosen the request.";
}

function selectedItemConstraintResponse(
  request: AuraStylingAgentRequest,
  error: unknown,
): AuraStylingAgentResponse | null {
  const missingRoles = stringList(errorDetails(error).missingRequiredRoles);
  const excluded = [...request.conversationContext?.session?.rejectedTerms ?? [],request.query].join(" ");
  const message = missingRoles.length === 1 && missingRoles[0] === "footwear" && /\b(?:wash|laundry|sneakers?|shoes?|boots?)\b/i.test(excluded)
    ? "I couldn’t find another available pair of shoes to finish this look. I’ll leave the unavailable pair out."
    : selectedItemConstraintMessage(error);
  if (!message) return null;
  const intent = classifyAuraStylingAgentIntent(request);
  const baseDiagnostics = diagnostics(shouldUseLangGraph() ? "langgraph" : "controlled-internal-graph");
  return sanitizeAgentResponse({
    mode: intent.mode,
    intent,
    message,
    suggestedActions: stringList(errorDetails(error).missingRequiredRoles).length ? [] : [
      {
        id: "try-another-item",
        label: "Try another item",
        type: "generate" as const,
        payload: { mode: "generate_outfit" },
      },
    ],
    ...(request.includeDiagnostics ? {
      diagnostics: {
        ...baseDiagnostics,
        mode: intent.mode,
        steps: ["classify_intent"],
        nodesExecuted: ["classify_intent"],
        errors: ["The selected closet items could not satisfy this request."],
      },
    } : {}),
  });
}

function appendNodeDiagnostics(
  diagnosticsValue: AuraStylingAgentDiagnostics,
  node: AuraAgentNodeName,
  status: "success" | "failed",
  durationMs: number,
  mode: AuraStylingAgentMode | undefined,
  error?: unknown,
): AuraStylingAgentDiagnostics {
  if (status === "failed" && isPersonalStaging()) {
    const thrown = error as { name?: string; code?: unknown; cause?: { code?: unknown }; stack?: string };
    const knownTypes = ["Error", "TypeError", "RangeError", "HttpsError", "APIConnectionError", "APIError"];
    const knownCodes = ["failed-precondition", "resource-exhausted", "permission-denied", "unavailable", "invalid-argument"];
    const safeCode = (code: unknown) => typeof code === "number" && Number.isInteger(code) && code >= 0 && code < 600
      ? code : typeof code === "string" && knownCodes.includes(code) ? code : null;
    // Report only a source location from our compiled styling module, never exception text, user data or URLs.
    const location = thrown?.stack?.match(/\/ai\/wardrobeIntelligence\/([A-Za-z]+\.js:\d+:\d+)\)?(?:\n|$)/)?.[1] ?? null;
    logger.warn("staging_stylist_node_failure", { node, type: knownTypes.includes(thrown?.name ?? "") ? thrown.name : "other",
      code: safeCode(thrown?.code), causeCode: safeCode(thrown?.cause?.code), location });
  }
  return {
    ...diagnosticsValue,
    mode: mode ?? diagnosticsValue.mode,
    steps: [...diagnosticsValue.steps, node],
    nodesExecuted: [...diagnosticsValue.nodesExecuted, node],
    nodeTimings: [
      ...diagnosticsValue.nodeTimings,
      { node, durationMs, status },
    ],
    errors: error ? [...diagnosticsValue.errors, errorMessage(error)] : diagnosticsValue.errors,
  };
}

function patchFromState(
  previous: AuraStylingAgentState,
  next: AuraStylingAgentState,
  diagnosticsValue: AuraStylingAgentDiagnostics,
): AgentStateUpdate {
  const patch: AgentStateUpdate = { diagnostics: diagnosticsValue };
  for (const key of STATE_KEYS) {
    if (next[key] !== previous[key]) {
      patch[key] = next[key] as never;
    }
  }
  return patch;
}

function timedLangGraphNode(node: AuraAgentNodeName, deps: AuraAgentDeps) {
  return async (state: AuraAgentGraphState): Promise<AgentStateUpdate> => {
    if (state.diagnostics.steps.length >= MAX_AGENT_STEPS) {
      throw new Error(`AURA styling agent exceeded max graph steps (${MAX_AGENT_STEPS}).`);
    }
    const current = state as AuraStylingAgentState;
    const startedAt = Date.now();
    try {
      const nextState = await NODE_REGISTRY[node](current, deps);
      const nextDiagnostics = appendNodeDiagnostics(
        nextState.diagnostics,
        node,
        "success",
        Date.now() - startedAt,
        nextState.intent?.mode,
      );
      return patchFromState(current, nextState, nextDiagnostics);
    } catch (error) {
      const failedDiagnostics = appendNodeDiagnostics(
        current.diagnostics,
        node,
        "failed",
        Date.now() - startedAt,
        current.intent?.mode,
        error,
      );
      current.diagnostics = failedDiagnostics;
      if (error instanceof HttpsError) throw error;
      throw new HttpsError("internal", "AURA could not finish this request. Please try again.");
    }
  };
}

function routeAfterClassify(state: AuraAgentGraphState): AuraAgentNodeName {
  const mode = state.intent?.mode ?? "unknown";
  if (mode === "generate_outfit") return "retrieve_style_memory";
  if (mode === "refine_outfit") return "resolve_refinement_context";
  if (mode === "explain_outfit") return "build_explanation_response";
  if (mode === "feedback") return "record_feedback";
  return "fallback_response";
}

export function createAuraStylingAgentLangGraph(deps: AuraAgentDeps = {}) {
  return new StateGraph(AuraAgentStateAnnotation)
    .addNode("classify_intent", timedLangGraphNode("classify_intent", deps))
    .addNode("retrieve_style_memory", timedLangGraphNode("retrieve_style_memory", deps))
    .addNode("retrieve_outfit_context", timedLangGraphNode("retrieve_outfit_context", deps))
    .addNode("generate_outfits", timedLangGraphNode("generate_outfits", deps))
    .addNode("build_agent_response", timedLangGraphNode("build_agent_response", deps))
    .addNode("resolve_refinement_context", timedLangGraphNode("resolve_refinement_context", deps))
    .addNode("build_explanation_response", timedLangGraphNode("build_explanation_response", deps))
    .addNode("record_feedback", timedLangGraphNode("record_feedback", deps))
    .addNode("build_feedback_response", timedLangGraphNode("build_feedback_response", deps))
    .addNode("fallback_response", timedLangGraphNode("fallback_response", deps))
    .addEdge(START, "classify_intent")
    .addConditionalEdges("classify_intent", routeAfterClassify, {
      retrieve_style_memory: "retrieve_style_memory",
      resolve_refinement_context: "resolve_refinement_context",
      build_explanation_response: "build_explanation_response",
      record_feedback: "record_feedback",
      fallback_response: "fallback_response",
    })
    .addEdge("retrieve_style_memory", "retrieve_outfit_context")
    .addEdge("retrieve_outfit_context", "generate_outfits")
    .addEdge("generate_outfits", "build_agent_response")
    .addEdge("build_agent_response", END)
    .addEdge("resolve_refinement_context", "retrieve_style_memory")
    .addEdge("build_explanation_response", END)
    .addEdge("record_feedback", "build_feedback_response")
    .addEdge("build_feedback_response", END)
    .addEdge("fallback_response", END)
    .compile({ name: "aura-styling-agent" });
}

function routeForInternal(state: AuraStylingAgentState): AuraAgentNodeName[] {
  const mode = state.intent?.mode ?? "unknown";
  if (mode === "generate_outfit") {
    return [
      "retrieve_style_memory",
      "retrieve_outfit_context",
      "generate_outfits",
      "build_agent_response",
    ];
  }
  if (mode === "refine_outfit") {
    return [
      "resolve_refinement_context",
      "retrieve_style_memory",
      "retrieve_outfit_context",
      "generate_outfits",
      "build_agent_response",
    ];
  }
  if (mode === "explain_outfit") return ["build_explanation_response"];
  if (mode === "feedback") return ["record_feedback", "build_feedback_response"];
  return ["fallback_response"];
}

async function executeInternalNode(
  name: AuraAgentNodeName,
  state: AuraStylingAgentState,
  deps: AuraAgentDeps,
): Promise<AuraStylingAgentState> {
  if (state.diagnostics.steps.length >= MAX_AGENT_STEPS) {
    throw new Error(`AURA styling agent exceeded max graph steps (${MAX_AGENT_STEPS}).`);
  }
  const startedAt = Date.now();
  try {
    const nextState = await NODE_REGISTRY[name](state, deps);
    return {
      ...nextState,
      diagnostics: appendNodeDiagnostics(
        nextState.diagnostics,
        name,
        "success",
        Date.now() - startedAt,
        nextState.intent?.mode,
      ),
    };
  } catch (error) {
    state.diagnostics = appendNodeDiagnostics(
      state.diagnostics,
      name,
      "failed",
      Date.now() - startedAt,
      state.intent?.mode,
      error,
    );
    throw error;
  }
}

export async function runAuraStylingAgentInternalGraph(
  uid: string,
  request: AuraStylingAgentRequest,
  deps: AuraAgentDeps = {},
): Promise<AuraStylingAgentResponse> {
  let state: AuraStylingAgentState = {
    uid,
    request,
    diagnostics: diagnostics("controlled-internal-graph"),
  };
  state = await executeInternalNode("classify_intent", state, deps);
  for (const node of routeForInternal(state)) {
    state = await executeInternalNode(node, state, deps);
  }
  if (!state.response) {
    throw new Error("AURA styling agent completed without a response.");
  }
  if (request.includeDiagnostics) {
    return {
      ...state.response,
      diagnostics: state.diagnostics,
    };
  }
  return state.response;
}

export function shouldUseLangGraph(): boolean {
  return process.env.AURA_AGENT_USE_LANGGRAPH !== "false";
}

export async function runAuraStylingAgentLangGraph(
  uid: string,
  request: AuraStylingAgentRequest,
  deps: AuraAgentDeps = {},
): Promise<AuraStylingAgentResponse> {
  const graph = createAuraStylingAgentLangGraph(deps);
  const state = await graph.invoke({
    uid,
    request,
    diagnostics: diagnostics("langgraph"),
  }, {
    recursionLimit: MAX_AGENT_STEPS,
  }) as AuraStylingAgentState;
  if (!state.response) {
    throw new Error("AURA LangGraph styling agent completed without a response.");
  }
  if (request.includeDiagnostics) {
    return {
      ...state.response,
      diagnostics: state.diagnostics,
    };
  }
  return state.response;
}

async function runClosetStylingGraph(
  uid: string,
  request: AuraStylingAgentRequest,
  deps: AuraAgentDeps = {},
): Promise<AuraStylingAgentResponse> {
  if (!shouldUseLangGraph()) {
    try {
      return await runAuraStylingAgentInternalGraph(uid, request, deps);
    } catch (error) {
      const selectedItemResponse = selectedItemConstraintResponse(request, error);
      if (selectedItemResponse) return selectedItemResponse;
      if (error instanceof HttpsError) throw error;
      throw new HttpsError("internal", "AURA could not finish this request. Please try again.");
    }
  }
  try {
    return await runAuraStylingAgentLangGraph(uid, request, deps);
  } catch (error) {
    const selectedItemResponse = selectedItemConstraintResponse(request, error);
    if (selectedItemResponse) return selectedItemResponse;
    if (error instanceof HttpsError) throw error;
    throw new HttpsError("internal", "AURA could not finish this request. Please try again.");
  }
}

export async function runAuraStylingAgentGraph(uid: string, request: AuraStylingAgentRequest, deps: AuraAgentDeps = {}): Promise<AuraStylingAgentResponse> {
  const query = request.query ?? "";
  if (isShoppingScopeOnly(query)) {
    const intent = classifyAuraStylingAgentIntent(request);
    return {mode:intent.mode, intent, message:"I’ll stick to your closet.", messageSource:"template",
      selectionEffect:"preserve", shoppingContext:parseStylistShoppingIntent(query), outfits:[], suggestedActions:[]};
  }
  const base = request.previousOutfit?.items;
  if (missingReference(request.query ?? "", Array.isArray(base) ? base : [])) {
    const intent = classifyAuraStylingAgentIntent(request);
    return {mode: intent.mode, intent, message: "Which look should I use? I can’t verify that piece in the current outfit.", messageSource: "template", outfits: [], suggestedActions: []};
  }
  return await runFinancialAgent(uid, request, deps) ?? await runWishlistAgent(uid, request, deps) ?? await runWardrobeAnalysisAgent(uid, request, deps) ?? await runStylistShopping(uid, request, runClosetStylingGraph, deps) ?? runClosetStylingGraph(uid, request, deps);
}
