import { compoundOccasion, occasionConflict } from "../../../../../shared/auraOccasions";
import { classifyAuraStylingAgentIntent } from "../agentIntent";
import { reduceAuraSessionContext } from "../../../../../shared/auraConversationState";

describe("compound occasion brief", () => {
  test.each([
    ["I have work during the day and dinner afterwards. Give me something suitable for both.", "office to dinner"],
    ["work followed by drinks", "office to drinks"],
    ["university followed by dinner", "campus to dinner"],
    ["business meeting followed by a date", "office to date"],
    ["dinner followed by a concert", "dinner to concert"],
    ["daytime event followed by an evening event", "daytime event to evening event"],
    ["casual lunch and evening plans", "lunch to evening event"],
    ["indoor event with outdoor walking", "indoor event to outdoor walk"],
  ])("%s", (query, expected) => {
    expect(classifyAuraStylingAgentIntent({query}).constraints.occasion).toBe(expected);
    expect(reduceAuraSessionContext(undefined, query).currentOccasion).toBe(expected);
  });
});

it("retains unrelated-occasion controls and does not combine alternative plans", () => {
  expect(occasionConflict("office", "nightclub")).toBe(true);
  expect(occasionConflict("dinner", "office")).toBe(true);
  expect(occasionConflict("office to dinner", "office")).toBe(true);
  expect(occasionConflict("work to dinner", "office to dinner")).toBe(false);
  expect(compoundOccasion("work or dinner")).toBeUndefined();
  expect(compoundOccasion("dinner, not an office event")).toBeUndefined();
});

it("keeps the single professional dress code and rejects unrelated late-night settings",()=>{
  expect(occasionConflict("business casual","nightclub")).toBe(true);
  expect(occasionConflict("professional meeting","cocktails")).toBe(true);
});

it("carries the interview dress code to validation without collapsing it into generic office wear",()=>{
  expect(classifyAuraStylingAgentIntent({query:"Give me a look for a job interview."}).constraints.occasion).toBe("interview");
});

it("recognizes an exhibition through evening without accepting unrelated settings", () => {
  const query = "I have a daytime exhibition and then a relaxed evening event. I want a skirt with an easy flat shoe.";
  expect(classifyAuraStylingAgentIntent({query}).constraints.occasion).toBe("daytime event to evening event");
  expect(reduceAuraSessionContext(undefined, query).currentOccasion).toBe("daytime event to evening event");
  for (const label of ["exhibition to evening", "daytime exhibition to relaxed evening event", "gallery exhibition → evening reception"]) {
    expect(occasionConflict("daytime event to evening event", label)).toBe(false);
  }
  for (const label of ["evening event", "exhibition", "office to evening", "exhibition to nightclub", "exhibition to evening to interview"]) {
    expect(occasionConflict("daytime event to evening event", label)).toBe(true);
  }
  expect(compoundOccasion("a daytime exhibition or an evening event")).toBeUndefined();
  expect(compoundOccasion("an evening exhibition")).toBeUndefined();
});

it.each([
  "I have a daytime exhibition and then a relaxed evening event. I want a skirt with an easy flat shoe.",
  "I have work during the day and dinner afterwards. Give me something suitable for both.",
])("recognizes the recorded styling brief in auto mode: %s", query => {
  expect(classifyAuraStylingAgentIntent({query, mode:"auto"}).mode).toBe("generate_outfit");
});

it("does not turn a negative instruction into a generation", () => {
  expect(classifyAuraStylingAgentIntent({query:"Daytime event then evening event. Do not give me anything."}).mode).toBe("unknown");
});

it("does not convert unrelated two-stop requests into outfits", () => {
  expect(classifyAuraStylingAgentIntent({query:"Daytime event then evening event. Give me a reminder."}).mode).toBe("unknown");
});

it("does not generate just because an itinerary has two stops", () => {
  expect(classifyAuraStylingAgentIntent({query:"I have a daytime exhibition and then an evening event."}).mode).toBe("unknown");
});
