/** Final-output grounding. Applies after ownership, role, laundry and ranking
 * repairs. Tags/material/appearance never establish technical performance. */
export type GroundingItem = {itemId?: string; id?: string; name?: string; itemName?: string; role?: string; colors?: string[]; aiMetadata?: Record<string, unknown>; sourceType?: string; source?: string; productRef?: unknown};
type GroundingOptions = {query?: string; occasion?: string; candidates?: GroundingItem[]};
const record = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown) => typeof v === 'string' ? v.trim() : '';
const name = (item: GroundingItem) => text(item.name ?? item.itemName);
const WORDS = /\b(?:waterproof|water[- ]resistant|snow[- ]ready|snow[- ]safe|snow protection|all[- ]day comfort|all[- ]day comfortable|warm enough|properly warm|safest|slip[- ]proof|non[- ]slip|traction|grip|breathable|breathability|handles? (?:the )?rain|keep(?:s)? (?:you|your feet) (?:dry|warm)|protect(?:s|ion)? (?:you )?(?:from|against) (?:rain|snow))\b/i;
const QUALIFIED = /\b(?:unknown (?:waterproofing|traction|performance)|not (?:known|recorded|verified|confirmed|rated|guaranteed)|can(?:not|'t) (?:verify|confirm|guarantee)|unverified|check|if (?:it|they)|need|missing|without (?:verified|known)|no (?:verified|recorded|known))\b/i;

export function unsupportedOutfitClaim(sentence: string, items: GroundingItem[]): boolean {
  if (!WORDS.test(sentence) && !/\b(?:built for (?:a )?long walk|work well for a cold walk)\b/i.test(sentence) && !/\b(?:comfortable|warm|safe|easy)\b.{0,45}\b(?:\d+[ -]*(?:minutes?|hours?|°|degrees)|all day)\b/i.test(sentence)) return false;
  if (QUALIFIED.test(sentence)) return false;
  // Technical statements require explicit verified properties on each piece
  // named in the sentence; a broad outfit claim requires every relevant piece.
  const named = items.filter(item => name(item) && sentence.toLowerCase().includes(name(item).toLowerCase()));
  const relevant = named.length ? named : items.filter(item => ['footwear','shoes','outerwear'].includes(item.role ?? ''));
  if (!relevant.length) return true;
  const required = /waterproof|handles? (?:the )?rain|keep.*dry/i.test(sentence) ? 'waterproof'
    : /water[- ]resistant/i.test(sentence) ? 'waterResistant'
      : /traction|grip|slip/i.test(sentence) ? 'traction'
        : /breathab/i.test(sentence) ? 'breathable' : null;
  // Temperature/duration/snow safety are not inferred even from waterproofing.
  return !required || relevant.some(item => record(item.aiMetadata?.verifiedPerformance)[required] !== true);
}

export function groundOutfitText(value: string, items: GroundingItem[], options: GroundingOptions = {}): string {
  const removed = (options.candidates ?? []).filter(candidate => !items.some(item => (item.itemId ?? item.id) === (candidate.itemId ?? candidate.id)));
  const pieces = value.split(/(?<=[.!?;])\s+|\n+/).filter(Boolean);
  return pieces.filter(sentence => {
    if (unsupportedOutfitClaim(sentence, items)) return false;
    if (removed.some(item => name(item).length > 5 && sentence.toLowerCase().includes(name(item).toLowerCase()))) return false;
    const roleWords: Record<string, RegExp> = {top:/\b(?:top|shirt|knit|tee|polo|sweater)\b/i,bottom:/\b(?:trousers|pants|jeans|skirt)\b/i,footwear:/\b(?:shoes|boots|sneakers|loafers)\b/i,outerwear:/\b(?:coat|jacket|puffer|shell|blazer)\b/i};
    for (const match of sentence.matchAll(/\b(black|white|brown|navy|blue|red|green|orange|pink|purple|grey|gray|stone|cream|camel)\s+((?:[\w-]+\s+){0,2}(?:top|shirt|knit|tee|polo|sweater|trousers|pants|jeans|skirt|shoes|boots|sneakers|loafers|coat|jacket|puffer|shell|blazer))\b/gi)) {
      const role = Object.keys(roleWords).find(key => roleWords[key].test(match[2]));
      const color = match[1].toLowerCase().replace('grey','gray');
      const matching = items.filter(item => (item.role === 'shoes' ? 'footwear' : item.role) === role);
      if (matching.length && !matching.some(item => [...item.colors ?? [], name(item)].some(v => v.toLowerCase().replace(/grey/g,'gray').includes(color)))) return false;
    }
    // Faux leather must not become genuine leather in the explanation.
    if (/\b(?:genuine|real) leather\b/i.test(sentence) && items.some(item => /faux|polyurethane|vegan/i.test(`${name(item)} ${item.aiMetadata?.material ?? ''}`)) && !items.some(item => /^(?:leather|genuine leather)$/i.test(text(item.aiMetadata?.material)))) return false;
    return true;
  }).join(' ').trim();
}

export function outfitEvidenceLimit(items: GroundingItem[], query = ''): string {
  if (!/\b(?:rain|snow|ice|icy|freezing)\b/i.test(query)) return '';
  const shoes = items.filter(item => ['shoes','footwear'].includes(item.role ?? ''));
  const unknown = shoes.filter(item => record(item.aiMetadata?.verifiedPerformance).waterproof !== true || (/snow|ice|icy/i.test(query) && record(item.aiMetadata?.verifiedPerformance).traction !== true));
  if (!unknown.length) return '';
  return /snow|ice|icy/i.test(query)
    ? `Waterproofing and icy-surface traction are not verified for ${unknown.map(name).join(' and ')}; check before the outdoor walk.`
    : `Waterproofing is not verified for ${unknown.map(name).join(' and ')}; check before walking in rain.`;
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
      let cleaned = groundOutfitText(value, items, options);
      if (key === 'title' || key === 'lookTitle') {
        const colors = value.match(/\b(?:navy|blue|orange|red|green|cream|white|black|brown)\b/gi) ?? [];
        if (colors.some(color => !items.some(item => [...item.colors ?? [], name(item)].some(v => v.toLowerCase().includes(color.toLowerCase()))))) cleaned = '';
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
