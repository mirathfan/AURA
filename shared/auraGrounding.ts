/** Final-output grounding. Applies after ownership, role, laundry and ranking
 * repairs. Tags/material/appearance never establish technical performance. */
export type GroundingItem = {itemId?: string; id?: string; name?: string; itemName?: string; role?: string; colors?: string[]; aiMetadata?: Record<string, unknown>; sourceType?: string; source?: string; productRef?: unknown};
type GroundingOptions = {previousItems?: GroundingItem[]; hasEditBase?: boolean; requiredIds?: string[]; query?: string; occasion?: string; candidates?: GroundingItem[]};
const record = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown) => typeof v === 'string' ? v.trim() : '';
const name = (item: GroundingItem) => text(item.name ?? item.itemName);
const WORDS = /\b(?:waterproof|water[- ]resistant|snow[- ]ready|snow[- ]safe|snow protection|all[- ]day comfort|all[- ]day comfortable|warm enough|properly warm|safest|slip[- ]proof|non[- ]slip|traction|grip|breathable|breathability|handles? (?:the )?rain|keep(?:s)? (?:you|your feet) (?:dry|warm)|protect(?:s|ion)? (?:you )?(?:from|against) (?:rain|snow))\b/i;
const INFERRED = /\b(?:most weather[- ]ready|best wet[- ]weather|weather[- ]credible|enough coverage for|rainproof protection|windproofing|guaranteed warmth|block(?:s|ing)? (?:the )?(?:wind|cold)|wind(?:proof| protection| resistant)|warmer (?:option|substitute|alternative|replacement)|(?:handle|handles|ready for|built for|protects? (?:you )?(?:from|against)) (?:the )?(?:walk|rain|wind|wet|cold|snow|ice)|rain protection|comfortable (?:both )?(?:inside|indoors|outdoors|for|through|on)|(?:keep|keeps|stay|stays) (?:it |you |your feet )?(?:comfortable|cozy|toasty|snug|dry|warm)|(?:easy|perfect|ideal|fine|good|suited|suitable) (?:for|at) (?:the )?\d+|(?:safe|secure|steady|solid footing) (?:on|in|for) (?:the )?(?:ice|snow|wet)|sure[- ]footed|weatherproof|rain[- ]ready|cuts? (?:the )?wind)\b/i;
const QUALIFIED = /\b(?:unknown (?:waterproofing|traction|performance)|not (?:known|recorded|verified|confirmed|rated|guaranteed)|can(?:not|'t) (?:verify|confirm|guarantee)|unverified|check (?:the )?(?:label|rating|sole)|if (?:it is|they are) rated|missing|without (?:verified|known)|no (?:verified|recorded|known))\b/i;

export function unsupportedOutfitClaim(sentence: string, items: GroundingItem[]): boolean {
  // Prior personal wear is a condition, not a technical assurance. Continue
  // checking any other claims in the same sentence.
  sentence = sentence.replace(/\bonly if (?:they|these|those|the shoes|the boots) (?:have |had )?(?:already )?felt comfortable (?:on|during) (?:a )?(?:similar|long|comparable) (?:outing|walk|occasion)\b/gi, "subject to prior wear");
  // A recorded outdoor temperature is context, never a garment rating.
  const temperature = /(?:-?\d+(?:\.\d+)?\s*(?:°|degrees?\b|[FC]\b))/i;
  const suitability = /\b(?:works?|makes? (?:it|this|that) work|needed warmth|enough (?:warmth|insulation)|right (?:for|amount of warmth)|will do|can cope|can handle|sufficient|suitable|ideal|perfect|rated)\b/i;
  if (/\b(?:works? well|ideal|perfect|suitable|comfortable|great)\b.{0,32}\b(?:standing|on your feet)\b.{0,30}\b(?:hours|all day)\b/i.test(sentence)) return true;
  if (temperature.test(sentence) && suitability.test(sentence) && !QUALIFIED.test(sentence)) return true;
  if (!INFERRED.test(sentence) && !WORDS.test(sentence) && !/\b(?:built for (?:a )?long walk|work well for a cold walk)\b/i.test(sentence) && !/\b(?:comfortable|warm|safe|easy)\b.{0,45}\b(?:\d+[ -]*(?:minutes?|hours?|°|degrees)|all day)\b/i.test(sentence)) return false;
  if (QUALIFIED.test(sentence) && !/\b(?:but|though|yet|however|will|guarantees?)\b/i.test(sentence)) return false;
  if (INFERRED.test(sentence)) return true;
  // Technical statements require explicit verified properties on each piece
  // named in the sentence; a broad outfit claim requires every relevant piece.
  const named = items.filter(item => name(item) && sentence.toLowerCase().includes(name(item).toLowerCase()));
  const relevant = named.length ? named : items.filter(item => ['footwear','shoes','outerwear'].includes(item.role ?? ''));
  if (!relevant.length) return true;
  const properties: [string, RegExp][] = [
    ['waterproof', /waterproof|handles? (?:the )?rain|keep.*dry/i],
    ['waterResistant', /water[- ]resistant/i], ['traction', /traction|grip|slip/i],
    ['breathable', /breathab/i],
  ];
  const required = properties.filter(([,pattern]) => pattern.test(sentence));
  return !required.length || relevant.some(item =>
    required.some(([key]) => record(item.aiMetadata?.verifiedPerformance)[key] !== true));
}

const garmentTypes = [
  /\bsneakers?\b/i, /\bboots?\b/i, /\boxfords?\b/i, /\bflats?\b/i, /\bloafers?\b/i,
  /\bsandals?\b/i, /\bheels?\b/i, /\bskirt\b/i, /\bjeans\b/i, /\bblazer\b/i, /\bpuffer\b/i,
  /\bdenim\b/i, /\bcashmere\b/i, /\bleather\b/i, /\blinen\b/i, /\bsilk\b/i, /\bwool\b/i,
];
function mismatchedDetail(value: string, items: GroundingItem[]) {
  return garmentTypes.some((pattern,index) => pattern.test(value) && !(index === 2 && items.some(item => item.role === "top" && /oxford/i.test(name(item))) && !/oxford shoes/i.test(value)) && !items.some(item =>
    (index >= 7 || !item.role || /^(?:shoes?|footwear)$/.test(item.role)) &&
    pattern.test([name(item),item.aiMetadata?.material].join(" "))));
}

export function groundedLookTitle(value: string, items: GroundingItem[], occasion = "") {
  const facts = items.map(item => [name(item),item.colors,item.aiMetadata?.material].join(" ")).join(" ").toLowerCase().replace(/grey/g,"gray");
  const colors = value.toLowerCase().replace(/grey/g,"gray").match(/\b(?:navy|olive|blue|orange|red|green|cream|white|black|brown|gray|pink|camel|burgundy|purple|yellow)\b/g) ?? [];
  const event = value.match(/\b(?:office|interview|wedding|dinner|date|vacation|beach|gym)\b/i)?.[0];
  if (value.trim() && !mismatchedDetail(value,items) && !unsupportedOutfitClaim(value,items) &&
      !colors.some(color => !facts.split(/\W+/).includes(color)) &&
      (!event || occasion.toLowerCase().includes(event.toLowerCase()))) return value;
  const anchor = facts.match(/\b(?:denim|blazer|skirt|knit|dress|chinos|trousers|overshirt|polo|cardigan|jacket)\b/)?.[0];
  if (anchor) return anchor[0].toUpperCase()+anchor.slice(1)+" Look";
  return items.some(i=>i.role==="outerwear") ? "Layered Look" : "Closet Look";
}

export function groundOutfitText(value: string, items: GroundingItem[], options: GroundingOptions = {}): string {
  const removed = (options.candidates ?? []).filter(candidate => !items.some(item => (item.itemId ?? item.id) === (candidate.itemId ?? candidate.id)));
  const critique = /\b(?:critique|be honest|what['’]?s wrong|improve (?:this|the) (?:look|outfit))\b/i.test(options.query ?? "");
  const previous = options.previousItems ?? [];
  const observed = (options.candidates ?? []).filter(i => previous.some(p=>p.itemId === i.itemId) ||
    (name(i).length > 5 && (options.query ?? "").toLowerCase().includes(name(i).toLowerCase())));
  const supported = (sentence: string) => {
    const observation = critique && /\b(?:feels?|looks?|makes?|pulls?|draws?|too|contrast|original)\b/i.test(sentence) &&
      !/\b(?:wear|pair|add|choose|use|keep|swap in|switch to|go with)\b/i.test(sentence);
    const reference = observation ? [...items, ...observed] : items;
    if (/\b(?:swap|replace|change)\b/i.test(sentence) && /\band keep (?:the|your)\b/i.test(sentence) && !options.hasEditBase) return false;
    if (/\b(?:than (?:the )?(?:first|second|third)|(?:first|second|third) (?:option|look|outfit) (?:is|was))\b/i.test(sentence)) return false;
    if (options.query && /\boffice\b/i.test(sentence) && !/\b(?:office|workwear|professional|business|at work|to work|work outfit)\b/i.test(options.query+" "+(options.occasion ?? ""))) return false;
    if (options.hasEditBase === false && /\b(?:adjusted|replaced|changed|swapped|restored|previous (?:version|look|outfit)|kept (?:the|your) (?:same|original)|stays? in place as requested)\b/i.test(sentence)) return false;
    if (options.requiredIds?.length === 0 && /\b(?:the|your) required\b/i.test(sentence)) return false;
    if (unsupportedOutfitClaim(sentence, items)) return false;
    // An explicitly optional article is not an assertion that it is on the card.
    const wearing = sentence.replace(/\bno (?:[a-z-]+ ){1,3}(?:needed|required)\b/gi, '');
    if (mismatchedDetail(wearing, reference) && !/\b(?:add|avoid|instead of|replaced|missing|without|rather than|no longer|unavailable|not verified|swap out)\b/i.test(sentence)) return false;
    if (removed.some(item => !(observation && observed.includes(item)) && name(item).length > 5 && sentence.toLowerCase().includes(name(item).toLowerCase()))) return false;
    const roleWords: Record<string, RegExp> = {top:/\b(?:top|shirt|knit|tee|polo|sweater)\b/i,bottom:/\b(?:trousers|pants|jeans|skirt)\b/i,footwear:/\b(?:shoes|boots|sneakers|loafers)\b/i,outerwear:/\b(?:coat|jacket|puffer|shell|blazer)\b/i};
    for (const match of sentence.matchAll(/\b(black|white|brown|navy|blue|red|green|orange|pink|purple|grey|gray|stone|cream|camel|olive|burgundy)\s+((?:[\w-]+\s+){0,2}(?:top|shirt|knit|tee|polo|sweater|trousers|pants|jeans|skirt|shoes|boots|sneakers|loafers|coat|jacket|puffer|shell|blazer))\b/gi)) {
      const role = Object.keys(roleWords).find(key => roleWords[key].test(match[2]));
      const color = match[1].toLowerCase().replace('grey','gray');
      const matching = reference.filter(item => (item.role === 'shoes' ? 'footwear' : item.role) === role);
      if (matching.length && !matching.some(item => [...item.colors ?? [], name(item)].some(v => v.toLowerCase().replace(/grey/g,'gray').includes(color)))) return false;
    }
    // Faux leather must not become genuine leather in the explanation.
    if (/\b(?:genuine|real) leather\b/i.test(sentence) && items.some(item => /faux|polyurethane|vegan/i.test(`${name(item)} ${item.aiMetadata?.material ?? ''}`)) && !items.some(item => /^(?:leather|genuine leather)$/i.test(text(item.aiMetadata?.material)))) return false;
    return true;
  };
  const result: string[] = [];
  let lostAntecedent = false;
  for (const sentence of value.trim().split(/(?<=[.!?])\s+|\n+/).filter(Boolean)) {
    const dependent = /^(?:it(?:'s|’s|\s)|they\b|these\b|those\b|this (?:is|keeps|makes|gives|works)|that (?:is|keeps|makes)|their\b|its\b|the same\b)/i;
    const ambient = /^it (?:is|was|will be) -?\d+\s*(?:°|degrees)/i.test(sentence);
    if (lostAntecedent && dependent.test(sentence) && !ambient) continue;
    if (supported(sentence)) { result.push(sentence); lostAntecedent = false; continue; }
    const clauses = sentence.split(/;\s*|,\s+(?:but|yet|however|although|while)\s+/i);
    let kept = false;
    for (const clause of clauses) {
      const part = clause.trim();
      if (clauses.length === 1 || !part || !supported(part) || (!kept && dependent.test(part)) ||
          !/\b(?:is|are|was|were|makes?|gives?|feels?|looks?|wear|pair|swap|try|keep|adds?|keeps?|works?|echo(?:es)?|sharpen(?:s)?|suits?|pulls?)\b/i.test(part)) continue;
      result.push(part[0].toUpperCase() + part.slice(1).replace(/[.,;:]*$/, "."));
      kept = true;
    }
    lostAntecedent = !kept;
  }
  return result.join(" ").trim().replace(/[;,:]$/,'.');
}

export function outfitEvidenceLimit(items: GroundingItem[], query = ''): string {
  if (!/\b(?:rain|snow|ice|icy|freezing)\b/i.test(query)) return '';
  const shoes = items.filter(item => ['shoes','footwear'].includes(item.role ?? ''));
  const icy = /\b(?:snow|ice|icy)\b/i.test(query);
  const cautions = new Set<string>();
  for (const shoe of shoes) {
    const facts = record(shoe.aiMetadata?.verifiedPerformance);
    const missingWater = facts.waterproof !== true;
    const missingGrip = icy && facts.traction !== true;
    if (!missingWater && !missingGrip) continue;
    const properties = missingWater && missingGrip ? 'Waterproofing and icy-surface traction are'
      : missingWater ? 'Waterproofing is' : 'Icy-surface traction is';
    const check = icy ? 'check before the outdoor walk' : 'check before walking in rain';
    cautions.add(`${properties} not verified for ${name(shoe)}; ${check}.`);
  }
  return [...cautions].join(' ');
}

const TEXT_FIELDS = new Set(['title','lookTitle','vibe','explanation','shortExplanation','stylingNote','reason','stylingTips','reply','message','description','whyItWorks','occasionFit','fitNote','note','warnings','personalizationLabel','personalizationNote','swapSuggestion','chips']);
export function groundOutfitSurface<T>(outfit: T, options: GroundingOptions = {}): T {
  const source = record(outfit);
  const rawItems = (Array.isArray(source.items) ? source.items : Array.isArray(source.pieces) ? source.pieces : []) as GroundingItem[];
  const items = rawItems.map(item => {
    const found = options.candidates?.find(candidate => (candidate.itemId ?? candidate.id) === (item.itemId ?? item.id));
    return {...item, ...(found ? {name: name(found), aiMetadata: found.aiMetadata, colors: found.colors} : {})};
  });
  if (!items.length) return outfit;
  const factual = items.map(name).filter(Boolean).join(', ');
  const walk = (value: unknown, key = ''): unknown => {
    if (typeof value === 'string') {
      if (!TEXT_FIELDS.has(key)) return value;
      const cleaned = groundOutfitText(value, items, options);
      if (key === 'title' || key === 'lookTitle') {
        return groundedLookTitle(cleaned, items, options.occasion ?? (options.query || text(source.occasion)));
      }
      return cleaned || (key === 'title' || key === 'lookTitle' ? `${options.occasion || 'Outfit'} layers` : key === 'explanation' || key === 'shortExplanation' ? factual : '');
    }
    if (Array.isArray(value)) return value.map(entry => walk(entry, key)).filter(entry => entry !== '');
    if (!value || typeof value !== 'object') return value;
    // Facts are not free-form prose and must never be rewritten as claims.
    if (['aiMetadata','product','productRef','scoreBreakdown'].includes(key)) return value;
    return Object.fromEntries(Object.entries(record(value)).map(([k,v]) => [k, walk(v,k)]));
  };
  const result = walk(source) as Record<string, unknown>;
  const limit = outfitEvidenceLimit(items, options.query);
  const explanationKey = 'shortExplanation' in source ? 'shortExplanation' : 'explanation';
  if (limit && !text(result[explanationKey]).includes(limit)) result[explanationKey] = `${text(result[explanationKey]) || factual} ${limit}`;
  return result as T;
}

/** Same final boundary for the callable and streaming legacy outfit paths. */
export function groundLegacyAuraResponse<T>(response: T, candidates: GroundingItem[] = [], query = ''): T {
  const result = {...record(response)};
  const options = {candidates, query};
  if (Array.isArray(result.lookOptions)) result.lookOptions = result.lookOptions.map(look => groundOutfitSurface(look, options));
  if (result.look) result.look = groundOutfitSurface(result.look, options);
  const first = record((result.lookOptions as unknown[] | undefined)?.[0] ?? result.look);
  const items = (Array.isArray(first.pieces) ? first.pieces : []) as GroundingItem[];
  if (items.length) {
    // Legacy responses also expose prose outside the look (reason, swap,
    // warnings and chips). Ground those without applying the first look's
    // item set to independently validated alternatives.
    const {look, lookOptions, ...outer} = result;
    const grounded = groundOutfitSurface({...outer, items}, options) as Record<string, unknown>;
    delete grounded.items;
    if (!('explanation' in outer)) delete grounded.explanation;
    Object.assign(result, grounded, ...(look ? [{look}] : []), ...(lookOptions ? [{lookOptions}] : []));
    const clean = groundOutfitText(text(result.reply), items, options);
    result.reply = clean || text(first.shortExplanation) || items.map(name).join(', ');
    result.title = groundOutfitText(text(result.title), items, options) || text(first.lookTitle);
  }
  return result as T;
}
