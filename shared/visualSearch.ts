import type { ProductOption } from './shoppingProducts';

export const VISUAL_SHARING_VERSION = 'visual-image-v1';
export type VisualSearchIntent = {
  instruction: string; maxPrice?: number; color?: string; brand?: string; excludeBrands: string[];
  category?: string; currency: string; country: string;
};
export type VisualSearchInput = VisualSearchIntent & { base64Image: string; sharingVersion: string; cacheOnly?: boolean };
export type VisualSearchResult = { products: ProductOption[]; cacheHit: boolean; status: 'ready' | 'empty'; latencyMs: number };
const categories = ['tops', 'bottoms', 'outerwear', 'footwear', 'accessories', 'one_piece'];
export function cleanVisualInstruction(value: unknown): string {
  return typeof value === 'string' ? value.replace(/https?:\/\/\S+|[\w.%+-]+@[\w.-]+\.[a-z]{2,}|\b[a-f\d]{8}-[a-f\d-]{27,}\b/gi, '')
    .replace(/[^a-zA-Z0-9 £€$&'.,-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180) : '';
}
export function parseVisualIntent(raw: Partial<VisualSearchIntent>, reference?: { price?: number; currency?: string }): VisualSearchIntent {
  const instruction = cleanVisualInstruction(raw.instruction);
  const amount = /\b(?:under|below|less than|up to|max(?:imum)?)\s*[$£€]?\s*(\d+(?:\.\d{1,2})?)/i.exec(instruction);
  const cheaper = reference && /\bcheaper\b/i.test(instruction) && reference.currency === raw.currency && typeof reference.price === 'number' && reference.price > 0.01
    ? Math.floor((reference.price - 0.01) * 100) / 100 : undefined;
  const prices = [raw.maxPrice, amount ? Number(amount[1]) : undefined, cheaper].filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= 100000);
  const color = cleanVisualInstruction(raw.color).toLowerCase() || /\b(black|white|brown|blue|red|green|beige|grey|gray|pink|purple|orange|yellow|navy|cream)\b/i.exec(instruction)?.[1]?.toLowerCase();
  const excluded = /\b(?:not|exclude|excluding|avoid|without)\s+([a-z][\w&-]*(?:\s+[a-z][\w&-]*)?)(?=\s*(?:,|$))/i.exec(instruction)?.[1];
  const brand = cleanVisualInstruction(raw.brand) || /\b(?:from|by|brand)\s+([a-z][\w&-]*(?:\s+[a-z][\w&-]*)?)(?=\s*(?:,|$))/i.exec(instruction)?.[1];
  return { instruction, ...(prices.length ? { maxPrice: Math.min(...prices) } : {}), ...(color ? { color } : {}), ...(brand ? { brand } : {}),
    excludeBrands: [...new Set([...(Array.isArray(raw.excludeBrands) ? raw.excludeBrands : []), ...(excluded ? [excluded] : [])].map(cleanVisualInstruction).filter(Boolean))].slice(0, 10),
    ...(categories.includes(raw.category ?? '') ? { category: raw.category } : {}),
    currency: /^[A-Z]{3}$/.test(raw.currency ?? '') ? raw.currency! : 'USD', country: /^[A-Z]{2}$/.test(raw.country ?? '') ? raw.country! : 'US' };
}
export function matchesVisualIntent(product: ProductOption, intent: VisualSearchIntent): boolean {
  const brand = product.brand.toLowerCase();
  return (!intent.category || product.category === intent.category) &&
    (!intent.brand || brand === intent.brand.toLowerCase()) && !intent.excludeBrands.some(b => b.toLowerCase() === brand) &&
    (!intent.color || (product.colours ?? []).some(c => c.toLowerCase().split(/[\s/-]+/).includes(intent.color!))) &&
    (intent.maxPrice === undefined || (typeof product.price === 'number' && product.price <= intent.maxPrice && product.currency === intent.currency));
}
