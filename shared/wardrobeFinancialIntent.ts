export type FinancialIntent =
  | "value"
  | "spending"
  | "expensive"
  | "low_cpw"
  | "high_cpw"
  | "used"
  | "more"
  | "count"
  | "target"
  | "brand"
  | "saved_outfit"
  | "complete_outfit"
  | "unworn"
  | "hypothetical";
export function wardrobeFinancialIntent(text: string): FinancialIntent | null {
  const q = text.toLowerCase();
  if (/(?:hypothetical|if i (?:wear|wore)|would.*per wear)/.test(q))
    return "hypothetical";
  if (
    /(?:how many|target|reach|below|under|less than).*(?:per wear|cost.per.wear)/.test(
      q,
    )
  )
    return "target";
  if (/most expensive.*(?:saved )?outfit/.test(q)) return "saved_outfit";
  if (/outfit.*(?:cost.*complete|complete.*cost)|cost me to complete/.test(q))
    return "complete_outfit";
  if (/brand.*(?:spent|spend)|(?:spent|spend).*brand/.test(q)) return "brand";
  if (/(?:lowest|best|low).*cost.per.wear/.test(q)) return "low_cpw";
  if (/(?:highest|high|worst).*cost.per.wear/.test(q)) return "high_cpw";
  if (/how many times.*(?:worn|wear)/.test(q)) return "count";
  if (/(?:bought|purchased?).*(?:(?:not|never).*(?:worn|wear)|unworn)|unworn purchases/.test(q))
    return "unworn";
  if (
    /(?:purchases|clothes|garments).*(?:use|wear|worn).*most|most.*(?:used|worn).*purchase/.test(
      q,
    )
  )
    return "used";
  if (/(?:clothes|garments|items|pieces).*(?:wear more|wear.*often)/.test(q))
    return "more";
  if (/most expensive.*(?:clothes|garments?|items?|pieces?|purchases?)/.test(q))
    return "expensive";
  if (/(?:wardrobe|closet).*(?:worth|value)|(?:worth|value).*wardrobe/.test(q))
    return "value";
  if (
    /(?:how much|total|history).*(?:spent|spend|spending)|spending (?:this|last)/.test(
      q,
    )
  )
    return "spending";
  return null;
}
/** Financial turns must not leak to a later external stylist/model request. */
export function withoutFinancialTurns<T extends { role: string; text: string }>(
  turns: T[],
): T[] {
  let financial = false;
  return turns.filter((turn) => {
    if (turn.role === "user")
      financial = wardrobeFinancialIntent(turn.text) !== null;
    return !financial;
  });
}
