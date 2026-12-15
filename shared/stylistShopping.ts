import type { ProductOption } from './shoppingProducts';
import { productOfferState } from './productOffer';
import { cleanVisualInstruction } from './visualSearch';

export type ShoppingRole = 'top' | 'bottom' | 'footwear' | 'outerwear' | 'accessory' | 'one_piece';
export type ShoppingBudget = { currency: string; totalMinor?: number; perItemMinor?: number; categoryMinor: Partial<Record<ShoppingRole, number>> };
export type StylistShoppingIntent = {
  mode: 'closet' | 'optional' | 'discover' | 'replace' | 'cheaper' | 'similar' | 'complete';
  permitted: boolean; onlyShopping: boolean; cheapest: boolean; targetRole?: ShoppingRole;
  comparisonCeilingMinor?: number;
  color?: string; fit?: string; brand?: string; excludeBrands: string[];
  occasion?: string; keepRoles: ShoppingRole[]; budget: ShoppingBudget; query: string;
};
export type ShoppingProductReference = {
  provider: 'channel3' | 'serpapi'; productId: string; merchant: string; currency: string; country: string;
  // SerpApi has no free ID refresh contract. Keep only its validated public link.
  productUrl?: string;
  selectedOptions?: { name: string; label: string }[];
};
export type ShoppingItemSource = {
  sourceType?: 'owned' | 'shopping'; productRef?: ShoppingProductReference; product?: ProductOption;
};
export const SHOPPING_ROLE_CATEGORY: Record<ShoppingRole, string> = {
  top: 'tops', bottom: 'bottoms', footwear: 'footwear', outerwear: 'outerwear', accessory: 'accessories', one_piece: 'one_piece',
};
export const SHOPPING_ROLE_NOUN: Record<ShoppingRole, string> = {
  top: 'top', bottom: 'trousers', footwear: 'shoes', outerwear: 'jacket', accessory: 'accessory', one_piece: 'dress',
};
const ROLE_PATTERNS: [ShoppingRole, RegExp][] = [
  ['footwear', /\b(?:shoes?|footwear|boots?|loafers?|sneakers?|heels?|sandals?)\b/i],
  ['outerwear', /\b(?:layers?|jackets?|coats?|blazers?|outerwear|overshirts?)\b/i],
  ['bottom', /\b(?:trousers?|pants?|jeans|shorts?|skirts?|bottoms?)\b/i],
  ['one_piece', /\b(?:dresses|dress|jumpsuits?|rompers?)\b/i],
  ['top', /\b(?:tops?|shirts?|t-shirts?|tees?|sweaters?|hoodies?|blouses?)\b/i],
  ['accessory', /\b(?:accessor(?:y|ies)|bags?|handbags?|belts?|watches|watch|sunglasses|scarves|jewell?ery)\b/i],
];
export function shoppingRole(text: string): ShoppingRole | undefined { return ROLE_PATTERNS.find(([, regex]) => regex.test(text))?.[0]; }
export function isShoppingItem(item: ShoppingItemSource) { return item.sourceType === 'shopping' || !!item.productRef; }
export function ownedOutfitItemIds(items: (ShoppingItemSource & { itemId?: string })[]) {
  return [...new Set(items.filter(item => !isShoppingItem(item)).map(item => item.itemId?.trim()).filter((id): id is string => !!id))];
}
export function currencyDigits(currency: string) {
  if (!/^[A-Z]{3}$/.test(currency)) return undefined;
  try { return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits; } catch { return undefined; }
}
export function moneyToMinor(amount: number, currency: string): number | undefined {
  const digits = currencyDigits(currency);
  if (digits === undefined || !Number.isFinite(amount) || amount < 0) return undefined;
  const value = Math.round((amount + Number.EPSILON) * 10 ** digits);
  return Number.isSafeInteger(value) && Math.abs(amount * 10 ** digits - value) < 0.000001 ? value : undefined;
}
export function minorToMoney(amount: number, currency: string) { return amount / 10 ** (currencyDigits(currency) ?? 2); }

const NO_SHOPPING = /\b(?:only (?:clothes|clothing|items|garments|what|things) (?:i |that i )?own|(?:closet|wardrobe)[ -]only|use (?:only )?(?:my |the )?(?:own|owned)|no (?:shopping|purchases?|buying)|(?:don'?t|do not|never) (?:want to )?(?:buy|shop)|without (?:buying|purchases?))\b/i;
/** Prior constraints describe a product, never a standing grant. Evaluate the
 * entire utterance before sanitizing or shortening the provider-facing query. */
export function catalogDirective(value: string) {
  const text = value.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g," ").trim();
  let denied = false, positive = "";
  for (const clause of text.split(/(?:[.!?;]|\b(?:but|however|instead please)\b|,(?=\s*(?:just |actually |please )?(?:show|find|search|stop|never|no\b|don)))/)) {
    const q = clause.trim();
    if (!q) continue;
    const refusal = NO_SHOPPING.test(q) ||
      /\b(?:forget shopping|keep shopping out|skip (?:buying|shopping)|never mind|nevermind|stop (?:looking|searching|shopping)|enough clothes|(?:only|entirely|just|strictly) (?:from |use |show me )?(?:my (?:own )?(?:closet|wardrobe|clothes)|what i (?:already )?own)|(?:with|use) what i (?:already )?own|owned only|own similar|worth (?:buying|purchasing)|without (?:buying|shopping)|buy nothing|no new (?:clothes|products|purchases))\b/.test(q) ||
      /\b(?:don't|do not|not|never|won't|can't|cannot|no need to)\b.{0,48}\b(?:buy|shop|shopping|purchase|search|find|look for|new|products?|spend|show|need|want)\b/.test(q);
    if (refusal) { denied = true; positive = ""; continue; }
    const explicit = /\b(?:find|show me|search for|look for|source)\b.{0,85}\b(?:new|similar|alternatives?|better|products?|jackets?|coats?|layers?|shoes?|sneakers?|boots?|loafers?|shirts?|trousers?|accessories|belts?|bags?|dresses|cheaper|cheapest)\b/.test(q) ||
      /\b(?:find|search|show me|shop)\b.*[$£€]\s*\d/.test(q) ||
      /\b(?:shop for|shopping (?:budget|under|only|for)|optional shopping|allow shopping|want to (?:buy|shop)|can i buy|should i buy|purchase options?|purchasable|buy me|help me (?:shop|buy))\b/.test(q);
    if (explicit && !/\b(?:from|in|using) my (?:own )?(?:closet|wardrobe)|\b(?:my|owned) (?:shoes|jacket|jeans|coat)\b(?!.*\b(?:under|instead)\b)/.test(q.split(/\b(?:to wear with|with my|for my)\b/)[0])) {
      denied = false; positive = q;
    }
  }
  const refinement = /^keep (?:everything else|(?:the |that )?(?:jacket|coat|shoes|boots|shirt|trousers))[.!]?$/i.test(text) || /^(?:(?:actually|please|instead|can you|show me|give me|make (?:it|them)|find|something|a|another|the|one|in)[, ]+){0,5}(?:cheaper|cheapest|under|below|less expensive|(?:shoes|jackets?|boots?|loafers?|trousers?) under|(?:something )?(?:brown|black|white|red|blue|green|navy|beige|wider)(?: instead)?\b|other colou?r|another (?:one|option|jacket))/.test(text);
  return {denied,positive,refinement: !denied && refinement && !/\b(?:closet|outfit|owned|wear|change)\b/.test(text)};
}

/** A scope change can stand alone or qualify another action. Consume only
 * clauses that express a scope change. Anything left is routed normally. */
export function isShoppingScopeOnly(value: string): boolean {
  if (!catalogDirective(value).denied) return false;
  const clauses = value.toLowerCase().replace(/[’]/g, "'").split(/[.!?;,]+|\b(?:and|but|then|however)\b/)
    .map(s => s.trim().replace(/^(?:(?:please|actually|just|for now)[, ]+)+/, "")).filter(Boolean);
  return clauses.length > 0 && clauses.every(clause => {
    // A denial modifying a positive instruction still requires that instruction.
    if (!catalogDirective(clause).denied || /\b(?:give|make|style|assemble|replace|swap|change|wear|explain|compare|calculate|show the|instead of)\b/.test(clause)) return false;
    const shoppingObject = /\b(?:buy|buying|shop|shopping|purchases?|purchasing|looking for|search for|products?|new clothes|anything new|enough clothes|closet|wardrobe|own(?:ed)?)\b/.test(clause);
    if (!shoppingObject && !/^(?:never\s?mind|stop looking|stop searching)$/.test(clause)) return false;
    return /^(?:(?:i )?(?:don't|do not|never|won't|cannot|can't|am not|have enough|already have enough|only want)|i'm not|no\b|no need|stop\b|skip\b|forget\b|never\s?mind|keep shopping out|(?:only |just )?(?:use|show me) |(?:closet|wardrobe|owned)[ -]only|only (?:my|what)|without (?:shopping|buying))/.test(clause);
  });
}

export function parseStylistShoppingIntent(query: string, previous?: StylistShoppingIntent, currency = 'USD'): StylistShoppingIntent {
  const directive = catalogDirective(query);
  const focus = directive.positive || query;
  const text = cleanVisualInstruction(directive.positive && /\b(?:don[’']t|never|do not|no need)\b/i.test(query) ? focus : query).slice(0, 180);
  const freshBrief = /\b(?:new (?:outfit|look|occasion)|start (?:over|again)|unrelated)\b/i.test(text);
  const continuing = !freshBrief && !!previous && !directive.denied && (directive.refinement || !!directive.positive || /\b(?:remove suggested|keep everything|change|replace|spend|per item|total budget)\b/i.test(text));
  // A declined request may still describe the price of a referenced product.
  // Keep that display context inert. It cannot authorize a follow-up.
  const prior = continuing || (!freshBrief && directive.denied && /\b(?:with what i own|forget shopping|worth buying)\b/i.test(text)) ? previous : undefined;
  const explicitCurrency = /\b(USD|GBP|EUR|CAD|AUD|INR|AED|JPY)\b/i.exec(text)?.[1]?.toUpperCase() ?? (text.includes('£') ? 'GBP' : text.includes('€') ? 'EUR' : undefined);
  const nextCurrency = explicitCurrency ?? prior?.budget.currency ?? currency;
  const budget: ShoppingBudget = prior && prior.budget.currency === nextCurrency
    ? { ...prior.budget, categoryMinor: { ...prior.budget.categoryMinor } } : { currency: nextCurrency, categoryMinor: {} };
  const ownedOnly = directive.denied;
  const discover = /\b(?:find|search|shop|show)\b/i.test(text) && !/\b(?:outfit|look|complete)\b/i.test(text);
  const ambiguousCheaper = /\bcheaper\b/i.test(text) && !shoppingRole(text) && !prior?.targetRole;
  const permitted = !ownedOnly && !ambiguousCheaper && (!!directive.positive || (directive.refinement && !!prior?.permitted));
  const keepRoles = [...new Set([...prior?.keepRoles ?? [], ...[...text.matchAll(/\bkeep (?:the |my )?([^,.]+?)(?=\s+and|,|\.|$)/gi)].flatMap(m => { const role = shoppingRole(m[1]); return role ? [role] : []; })])];
  const changeText = /\b(?:change|replace|swap|find|cheaper)\b([^.!]+)/i.exec(text)?.[1] ?? text;
  const targetRole = shoppingRole((directive.positive ? focus : changeText).split(/\b(?:to wear with|to pair with|with my|for my)\b/i)[0]) ?? prior?.targetRole;
  // Scope the amount explicitly; a follow-up amount replaces its prior scope.
  const amount = /(?:\b(?:under|below|maximum|max|budget(?: of)?|no more than|spend(?: another| up to)?|including)\s*)?(?:\b(?:USD|GBP|EUR|CAD|AUD|INR|AED|JPY)\s*|[$£€]\s*)(\d+(?:\.\d{1,3})?)/i.exec(text)
    ?? /\b(?:under|below|maximum|max|budget(?: of)?|spend(?: another| up to)?|no more than)\s+(\d+(?:\.\d{1,3})?)/i.exec(text);
  if (amount) {
    let minor = moneyToMinor(Number(amount[1]), nextCurrency);
    if (minor !== undefined && /\b(?:under|below)\s+(?:[A-Z]{3}\s*)?[$£€]?\s*\d/i.test(text)) minor = Math.max(0, minor - 1);
    if (minor !== undefined) {
      if (/\b(?:per (?:item|product|piece)|each)\b/i.test(text)) budget.perItemMinor = minor;
      else if (targetRole && !/\b(?:total|including|overall|another)\b/i.test(text) && /\b(?:on|for)\b|\b(?:shoes?|jacket|trousers?|accessor(?:y|ies))\b/i.test(text)) budget.categoryMinor[targetRole] = minor;
      else budget.totalMinor = minor;
    }
  }
  const color = /\b(?:in|something|make (?:it|them)|show me)\s+(?:something\s+)?(black|white|brown|blue|red|green|navy|beige|grey|gray|cream)\b/i.exec(text)?.[1]?.toLowerCase()
    ?? /\b(black|white|brown|blue|red|green|navy|beige|grey|gray|cream)\b/i.exec(text)?.[1]?.toLowerCase() ?? prior?.color;
  const brand = /\b(?:from|by|brand)\s+([a-z][a-z&'-]*(?:\s+[a-z][a-z&'-]*)?)(?=\s*(?:,|$|under|below))/i.exec(text)?.[1]?.trim() ?? prior?.brand;
  const excluded = /\b(?:avoid|not|exclude)\s+([a-z][a-z&'-]*(?:\s+[a-z][a-z&'-]*)?)(?=\s*(?:,|$))/i.exec(text)?.[1];
  const occasion = /\b(date|wedding|interview|office|work|formal|party|gym|casual)\b/i.exec(text)?.[1]?.toLowerCase() ?? prior?.occasion;
  const mode = !permitted ? 'closet' : /\bcheaper|cheapest\b/i.test(text) ? 'cheaper' : /\bsimilar\b/i.test(text) ? 'similar'
    : /\bcomplete\b/i.test(text) ? 'complete'
      : prior?.mode === 'discover' && !/\b(?:outfit|look)\b/i.test(text) ? 'discover'
        : prior?.permitted || /\b(?:replace|better|change|swap)\b/i.test(text) ? 'replace' : discover ? 'discover' : 'optional';
  return { mode, permitted, onlyShopping: permitted && (/\b(?:only shopping|shopping only|only (?:new|purchasable) (?:items|products)|all new)\b/i.test(text) || (prior?.onlyShopping ?? false)),
    cheapest: /\bcheaper|cheapest\b/i.test(text) || !!prior?.cheapest, ...(targetRole ? { targetRole } : {}), ...(color ? {color} : {}), ...(brand ? {brand} : {}),
    ...(/\bwide(?:r)?(?:[ -]fit)?\b/i.test(text) ? {fit:'wide'} : prior?.fit ? {fit:prior.fit} : {}),
    ...(prior?.comparisonCeilingMinor !== undefined && prior.targetRole === targetRole ? {comparisonCeilingMinor:prior.comparisonCeilingMinor} : {}),
    excludeBrands: [...new Set([...(prior?.excludeBrands ?? []), ...(excluded ? [excluded] : [])])].slice(0, 10),
    ...(occasion ? {occasion} : {}), keepRoles, budget, query: text };
}

export function additionalOutfitCost(items: (ShoppingItemSource & { role: string; itemId?: string })[], budget: ShoppingBudget, now = Date.now()) {
  let total = 0, unknown = 0; const issues: string[] = [], seen = new Set<string>(), categories: Record<string,number> = {};
  for (const item of items) {
    if (!isShoppingItem(item)) continue;
    const key = item.productRef ? `${item.productRef.provider}:${item.productRef.productId}:${item.productRef.merchant}` : item.product?.id;
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    const product = item.product;
    const amount = product?.currency === budget.currency && typeof product.price === 'number' ? moneyToMinor(product.price, budget.currency) : undefined;
    if (amount === undefined || !product || amount <= 0) { unknown++; issues.push('unknown_price_or_currency'); continue; }
    const state = productOfferState(product, now);
    if (state.needsRefresh) issues.push('stale_price');
    if (state.availability === 'unavailable') issues.push('unavailable');
    total += amount; categories[item.role] = (categories[item.role] ?? 0) + amount;
    if (typeof budget.perItemMinor === 'number' && amount > budget.perItemMinor) issues.push('per_item_budget');
  }
  for (const [role, amount] of Object.entries(categories)) {
    const cap = budget.categoryMinor[role as ShoppingRole];
    if (typeof cap === 'number' && amount > cap) issues.push('category_budget');
  }
  if (typeof budget.totalMinor === 'number' && total > budget.totalMinor) issues.push('total_budget');
  return { currency: budget.currency, additionalMinor: unknown ? null : total, unknownPrices: unknown,
    estimated: items.some(isShoppingItem), eligible: !issues.length, issues: [...new Set(issues)], taxAndShippingExcluded: true as const };
}

function publicMerchantUrl(value: unknown, merchant: string) {
  try {
    const url = new URL(String(value));
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      (host === merchant.toLowerCase().replace(/^www\./, '') || host.endsWith('.' + merchant.toLowerCase().replace(/^www\./, ''))) &&
      !/^(?:localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(host);
  } catch { return false; }
}
export function productReference(product: ProductOption): ShoppingProductReference | undefined {
  if (!product.sourceProvider || !product.currency || !product.merchant) return undefined;
  let merchant = product.merchant;
  try { if(product.sourceProvider === 'serpapi') merchant = new URL(product.productUrl).hostname.replace(/^www\./, ''); } catch { return undefined; }
  const ref: ShoppingProductReference = {provider:product.sourceProvider,productId:product.providerProductId || product.id,merchant,
    currency:product.currency,country:product.country??'US',...(product.selectedOptions?.length ? {selectedOptions:product.selectedOptions} : {}),...(product.sourceProvider === 'serpapi'?{productUrl:product.productUrl}:{})};
  // The server normalizer validates the provider's attributed offer URL and its
  // separate merchant identity. Preserve that link instead of rewriting it.
  let attributedOffer = false;
  try {
    attributedOffer = product.sourceProvider === 'channel3' && product.affiliateEligible &&
      ['buy.trychannel3.com','www.buy.trychannel3.com'].includes(new URL(product.productUrl).hostname) &&
      publicMerchantUrl(product.productUrl,'buy.trychannel3.com');
  } catch { /* An invalid URL cannot establish a product reference. */ }
  return validProductReference(ref) && (publicMerchantUrl(product.productUrl,merchant) || attributedOffer) ? ref : undefined;
}
export function validProductReference(value: unknown): value is ShoppingProductReference {
  if (!value || typeof value !== 'object') return false;
  const ref = value as ShoppingProductReference;
  return ['channel3','serpapi'].includes(ref.provider) && /^[a-zA-Z0-9_-]{1,160}$/.test(ref.productId ?? '') &&
    /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(ref.merchant ?? '') && /^[A-Z]{3}$/.test(ref.currency ?? '') && /^[a-z]{2}$/i.test(ref.country ?? '') &&
    (ref.selectedOptions === undefined || (Array.isArray(ref.selectedOptions) && ref.selectedOptions.length <= 12 && ref.selectedOptions.every(o => typeof o?.name === 'string' && !!o.name.trim() && o.name.length <= 80 && typeof o.label === 'string' && !!o.label.trim() && o.label.length <= 100) && new Set(ref.selectedOptions.map(o => o.name.trim().toLowerCase())).size === ref.selectedOptions.length)) &&
    (ref.provider !== 'serpapi' || publicMerchantUrl(ref.productUrl,ref.merchant));
}
export function cleanProductReference(value: unknown): ShoppingProductReference | undefined {
  if (!validProductReference(value)) return undefined;
  return { provider:value.provider, productId:value.productId, merchant:value.merchant, currency:value.currency, country:value.country,
    ...(value.selectedOptions?.length ? {selectedOptions:value.selectedOptions.map(o => ({name:o.name.trim().toLowerCase(),label:o.label.trim().toLowerCase()}))} : {}),
    ...(value.provider === 'serpapi' ? {productUrl:value.productUrl} : {}) };
}
export function readShoppingContext(value: unknown): StylistShoppingIntent | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as Partial<StylistShoppingIntent>;
  if (!raw.budget || !/^[A-Z]{3}$/.test(raw.budget.currency ?? '')) return undefined;
  const limit = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= 100_000_000 ? v : undefined;
  const base = parseStylistShoppingIntent(raw.query ?? '', undefined, raw.budget.currency);
  return { ...base, permitted: raw.permitted === true, mode: ['closet','optional','discover','replace','cheaper','similar','complete'].includes(raw.mode ?? '') ? raw.mode! : 'closet',
    onlyShopping: raw.onlyShopping === true, cheapest: raw.cheapest === true,
    ...(limit(raw.comparisonCeilingMinor) !== undefined ? {comparisonCeilingMinor:limit(raw.comparisonCeilingMinor)} : {}),
    targetRole: raw.targetRole && raw.targetRole in SHOPPING_ROLE_NOUN ? raw.targetRole : undefined,
    color: cleanVisualInstruction(raw.color) || undefined, brand: cleanVisualInstruction(raw.brand) || undefined,
    fit: cleanVisualInstruction(raw.fit) || undefined, occasion: cleanVisualInstruction(raw.occasion) || undefined,
    keepRoles: (Array.isArray(raw.keepRoles) ? raw.keepRoles : []).filter(r => r in SHOPPING_ROLE_NOUN).slice(0,6),
    excludeBrands: (Array.isArray(raw.excludeBrands) ? raw.excludeBrands : []).slice(0,10).map(cleanVisualInstruction).filter(Boolean),
    budget: { currency: raw.budget.currency, ...(limit(raw.budget.totalMinor) !== undefined ? {totalMinor:limit(raw.budget.totalMinor)} : {}), ...(limit(raw.budget.perItemMinor) !== undefined ? {perItemMinor:limit(raw.budget.perItemMinor)} : {}),
      categoryMinor:Object.fromEntries(Object.entries(raw.budget.categoryMinor ?? {}).filter(([role,n])=>role in SHOPPING_ROLE_NOUN && limit(n) !== undefined)) } };
}
// Shared by chat storage, local cache and saved ideas. Never persist catalog photos/offers.
export function stripShoppingSnapshots<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripShoppingSnapshots) as T;
  if (!value || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;
  if (record.sourceType === 'shopping' || record.productRef) {
    const role = typeof record.role === 'string' && record.role in SHOPPING_ROLE_NOUN ? record.role as ShoppingRole : 'accessory';
    return { sourceType:'shopping', itemId:'', role, category:SHOPPING_ROLE_CATEGORY[role], name:`Suggested ${SHOPPING_ROLE_NOUN[role]}`,
      colors:[], imageUrl:null, reason:'Saved product idea. Refresh the offer before choosing.',
      ...(validProductReference(record.productRef) ? {productRef: cleanProductReference(record.productRef)} : {}) } as T;
  }
  return Object.fromEntries(Object.entries(record).filter(([key]) => key !== 'shoppingProducts' && key !== 'additionalCost').map(([key,entry])=>[key,stripShoppingSnapshots(entry)])) as T;
}
