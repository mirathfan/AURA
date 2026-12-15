#!/usr/bin/env node

// Live outfit quality eval. Sends ONLY the synthetic closet and scenarios in
// src/ai/wardrobeIntelligence/evals/liveEvalCases.ts to the model provider.
// It reads no user data and no Firestore, which is why it talks to the
// provider directly instead of through the per-user consent transport that
// deployed code must use.
//
// Usage (from functions/, after a build):
//   node scripts/runAuraLiveEval.cjs                      plan only, no calls
//   node scripts/runAuraLiveEval.cjs --confirm-spend      run it
// Options:
//   --cases id1,id2        only these cases
//   --set core|heldout|all which case set to run (default core)
//   --no-judge             skip the blind judge
//   --generation-model m   override the outfit model
//   --judge-model m        judge model (default gpt-5.4)
//   --seed s               seed for the blind A/B order
//   --output path          JSON report path (default reports/aura-live-eval-report.json)
//   --max-requests n       required for live execution; counts repairs and failed attempts
//   --max-usd amount       required hard conservative reservation ceiling for live execution
//   --max-input-tokens n   conservative byte-derived input ceiling (default 32768)
//   --max-output-tokens n  output/reasoning token ceiling per request (default 2048)

const { PRICES, validateLimits, createBudgetedClient } = require("./lib/liveEvalBudget.cjs");

function arg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  let liveEval;
  try {
    liveEval = require("../lib/functions/src/ai/wardrobeIntelligence/evals/liveEval.js");
  } catch (error) {
    throw new Error("Build output not found. Build functions first (tsc), then rerun.");
  }
  const caseIds = arg("--cases") ? arg("--cases").split(",").map((id) => id.trim()).filter(Boolean) : undefined;
  const withJudge = !process.argv.includes("--no-judge");
  const caseSet = ["core", "heldout", "all"].includes(arg("--set")) ? arg("--set") : "core";
  const cases = liveEval.selectLiveEvalCases(caseIds, caseSet);
  const calls = liveEval.estimateLiveEvalCalls(cases.length, withJudge);
  const limits = validateLimits({ maxRequests: arg("--max-requests") || calls.maximum, maxUSD: arg("--max-usd") || 3,
    maxInputTokens: arg("--max-input-tokens"), maxOutputTokens: arg("--max-output-tokens") });
  const generationModel = arg("--generation-model") || require("../lib/functions/src/ai/wardrobeIntelligence/config.js").outfitGenerationConfig().model;
  const judgeModel = arg("--judge-model") || "gpt-5.4";
  for (const model of [generationModel, ...(withJudge ? [judgeModel] : [])]) if (!PRICES[model]) throw new Error("Selected model requires reviewed pricing before execution.");
  const generationCeiling = (limits.maxInputTokens * PRICES[generationModel].input + limits.maxOutputTokens * PRICES[generationModel].output) / 1e6;
  const judgeCeiling = withJudge ? (limits.maxInputTokens * PRICES[judgeModel].input + limits.maxOutputTokens * PRICES[judgeModel].output) / 1e6 : 0;
  console.log(`Live eval plan: ${cases.length} case(s), ${calls.minimum}-${calls.maximum} model calls${withJudge ? " including the judge" : ""}.`);
  console.log("Only synthetic eval data is sent. No user data is read.");
  console.log(`Worst-case full-suite reservation estimate: USD ${(cases.length * (4 * generationCeiling + judgeCeiling)).toFixed(4)}. Hard limits: ${limits.maxRequests} attempts / USD ${limits.maxUSD}.`);

  if (!process.argv.includes("--confirm-spend")) {
    console.log("Nothing was sent. Re-run with --confirm-spend to make the calls.");
    return;
  }
  if (!arg("--max-requests") || !arg("--max-usd")) throw new Error("Live execution requires explicit --max-requests and --max-usd limits.");
  const apiKey = String(process.env.OPENAI_API_KEY || "").trim();
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set in this shell.");

  const OpenAI = require("openai");
  const Client = OpenAI.default || OpenAI;
  const outputPath = arg("--output") || "reports/aura-live-eval-report.json";
  const client = createBudgetedClient(new Client({ apiKey, maxRetries: 0, timeout: 60000 }), { ...limits, ledgerPath: `${outputPath}.usage.json` });
  let report;
  try { report = await liveEval.runLiveEval({
    generationClient: client,
    judgeClient: withJudge ? client : undefined,
    generationModel,
    judgeModel,
    caseIds,
    caseSet,
    seed: arg("--seed"),
    onProgress: (message) => console.log(message),
  }); } finally { client.close(); }
  report.costControl = client.state;
  const paths = await liveEval.writeLiveEvalReports(report, outputPath);
  const { summary } = report;
  console.log("");
  console.log(`Cases with a hard-check violation: baseline ${summary.casesWithViolations.baseline}, full ${summary.casesWithViolations.full} of ${summary.totalCases}.`);
  if (summary.judge.judgedCases) {
    console.log(`Blind judge: full ${summary.judge.fullWins}, baseline ${summary.judge.baselineWins}, tie ${summary.judge.ties}.`);
  }
  console.log(`Report: ${paths.markdownPath}`);
  console.log(`Blind rating sheet: ${paths.blindSheetPath}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
