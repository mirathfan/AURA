/** Ordered settings in a single styling brief. Persist a label in the existing
 * occasion field so older clients and stored messages remain compatible. */
const settings: [string, RegExp][] = [
  ["interview", /\binterview\b/gi],
  ["office", /\b(?:office|business(?: meeting| casual)?|professional(?: meeting)?|corporate|meeting|workplace|workwear|work(?! (?:it|with|well|for|out|in|on|this|that)\b))\b/gi],
  ["campus", /\b(?:university|campus|college|classes)\b/gi],
  ["lunch", /\b(?:brunch|lunch)\b/gi],
  ["dinner", /\b(?:supper|dinner|restaurant)\b/gi],
  ["date", /\bdate(?: night)?\b/gi],
  ["drinks", /\b(?:drinks|cocktails)\b/gi],
  ["concert", /\bconcert\b/gi],
  ["nightclub", /\b(?:nightclub|clubbing|night club)\b/gi],
  ["daytime event", /\bdaytime (?:event|plans|exhibition)\b/gi],
  ["evening event", /\bevening (?:event|plans)\b/gi],
  ["indoor event", /\bindoor (?:event|celebration)\b/gi],
  ["outdoor walk", /\b(?:outdoor walk(?:ing)?|walking outside|walk outdoors)\b/gi],
];

function mentions(value: string) {
  return settings.flatMap(([label, pattern]) =>
    Array.from(value.matchAll(pattern), m => ({label, at: m.index ?? 0, end: (m.index ?? 0) + m[0].length})))
    .sort((a,b) => a.at - b.at);
}

export function compoundOccasion(value: string): string | undefined {
  const hits = mentions(value);
  const stops: string[] = [];
  for (let i = 1; i < hits.length; i++) {
    const left = hits[i-1], right = hits[i];
    const link = value.slice(left.end, right.at);
    if (left.label === right.label || link.length > 65 || /[.!?]|\b(?:not|never|or|instead of|rather than)\b/i.test(link) ||
        !/\b(?:to|then|after|followed by|before|and|with|through|into)\b/i.test(link)) continue;
    if (/\b(?:no|not|skip|avoid)\s+(?:the\s+)?$/i.test(value.slice(0,left.at))) continue;
    if (!stops.includes(left.label)) stops.push(left.label);
    if (!stops.includes(right.label)) stops.push(right.label);
  }
  return stops.length > 1 ? stops.join(" to ") : undefined;
}

export function occasionConflict(request: string, proposed: string): boolean {
  const wanted = mentions(request).map(m=>m.label);
  const compound = compoundOccasion(request);
  // Short card labels can omit "daytime" and "event" for this specific transition.
  // Do not infer a second stop for a standalone exhibition or an evening alone.
  const label = compound === "daytime event to evening event"
    ? proposed.replace(/\b(?:daytime )?(?:gallery )?exhibition\b(?:\s*(?:-to-|→)\s*|\s+(?:to|then|through|into|followed by|and(?: then)?)\s+)(?:(?:a|an|the) )?(?:relaxed )?evening\b(?: (?:event|plans|reception))?/i,
      "daytime event to evening event")
    : proposed;
  const actual = mentions(label).map(m=>m.label);
  if (compound) return compound.split(" to ").some(stop=>!actual.includes(stop)) ||
    actual.some(stop=>!wanted.includes(stop));
  const work = (s: string) => ["office","interview"].includes(s);
  const evening = (s: string) => ["date","dinner","drinks","nightclub","evening event"].includes(s);
  return (wanted.some(work) && actual.some(evening)) || (wanted.some(evening) && actual.some(work));
}
