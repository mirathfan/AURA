type Piece = {name?: unknown; category?: unknown; role?: unknown; colors?: unknown; itemId?: unknown};
export function matchesDescription(items: Piece[], description: string) {
  const normalize = (s: string) => s.toLowerCase().replace(/grey/g,"gray").split(/[^a-z0-9]+/).map(w => w.replace(/s$/,""));
  const required = normalize(description).filter(w => w && !["a","the","an","my","with","in","on","it","that","from","earlier"].includes(w));
  return !!required.length && items.some(item => {
    const words = normalize([item.name ?? item.itemId,item.category,item.role,item.colors].join(" "));
    return required.every(word => words.includes(word));
  });
}

export function lookDescription(text: string) {
  return /\b(?:one|the look|the outfit) with (?:the |a )?([a-z -]+?)(?=,|[.!?;]|\s+(?:but|then|and change|from earlier)\b|$)/i.exec(text)?.[1] ??
    /\b(?:go with|back to|choose|use) (?:the )?([a-z -]{0,28}?(?:dress|skirt|jacket|boots|sneakers)) (?:look|version|outfit)\b/i.exec(text)?.[1];
}

export function missingReference(query: string, pieces: Piece[]) {
  const text = query.toLowerCase();
  const description = lookDescription(text);
  if (description && !matchesDescription(pieces, description)) return true;
  if (/\b(?:jacket|coat|shirt|boots|shoes|dress|skirt) from yesterday\b/.test(text)) return true;
  const specific = /\b(?:replace|change|swap|remove|bring back|keep) (?:only |just )?(?:the |those |these |that |its )((?:[a-z]+ )?(?:skirt|dress|boots?|sneakers?|jacket|jeans|loafers?|coat))\b/.exec(text)?.[1];
  if (specific && !matchesDescription(pieces,specific)) {
    // Generic jacket edits address the outerwear slot. Named garments and
    // subtypes such as boots or skirts still require an exact match.
    return !(specific === "jacket" && pieces.filter(p=>p.role==="outerwear").length===1);
  }
  return !pieces.length && /\b(?:previous (?:outfit|look)|(?:change|swap|replace|edit|freshen up) (?:just |only )?(?:its |the |those |these |that |this )(?:top|pants|bottom|trousers|shoes?|footwear|layer|shirt|look|outfit)|(?:middle|last|first|second|third) (?:one|outfit|look|option))\b/.test(text);
}

/** Resolve "the same jeans" from a user-named garment when there was no
 * generated card (for example, an earlier product search). */
export function priorGarmentReference(text: string, prior: string, inventory: (Piece & {id:string})[]) {
  const role = /\b(?:same|those|that) (jeans|trousers|pants|jacket|coat|shoes|sneakers|boots|shirt|skirt|dress)\b/i.exec(text)?.[1]?.toLowerCase();
  if (!role) return undefined;
  const phrase = new RegExp("\\bmy ((?:[\\w-]+ ){0,4}"+role+")\\b","i").exec(prior)?.[1];
  if (!phrase) return null;
  const matching = inventory.filter(item=>matchesDescription([item],phrase));
  return matching.length === 1 ? matching[0].id : null;
}
