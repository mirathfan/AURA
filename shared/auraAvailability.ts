/** Status statements are conversation evidence. A mutation requires a separate
 * imperative and an explicit choice in the current chat. */
export function availabilityExclusions(message: string): string[] {
  const text = message.toLowerCase().replace(/[’]/g, "'");
  const clauses = text.split(/[.!?;,]|\b(?:but|and|because)\b/);
  return clauses.flatMap(clause => {
    const match = /^\s*(?:(?:my|the|those|these|that)\s+)?([a-z -]{2,60}?)\s+(?:are|is|has|have)\s+(?:still |just |already )?(?:in (?:the )?(?:wash|laundry|washer)|dirty|unavailable|at the cleaner|gone to the cleaner|being washed)\b/.exec(clause);
    return match ? [match[1].trim()] : [];
  });
}

export function laundryRevision(data: Record<string, unknown>) {
  const stamp = (v: unknown) => {
    const t = v as {seconds?: number; nanoseconds?: number} | null;
    return t?.seconds != null ? [t.seconds,t.nanoseconds] : typeof v === "number" ? v : null;
  };
  return JSON.stringify([data.name, data.category, data.subCategory, data.primaryColor, data.brand,
    data.status, data.laundryStatus, stamp(data.createdAt), stamp(data.updatedAt), stamp(data.laundryUpdatedAt)]);
}
