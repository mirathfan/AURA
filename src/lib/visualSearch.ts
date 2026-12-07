import { getFunctions, httpsCallable } from 'firebase/functions';
import { onAuthStateChanged } from 'firebase/auth';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { app, auth } from './firebase';
import { requireClientAiConsent } from '../privacy/consentClient';
import { parseVisualIntent, VISUAL_SHARING_VERSION } from '../../shared/visualSearch';
import type { VisualSearchIntent, VisualSearchResult } from '../../shared/visualSearch';
import type { ProductOption } from '../../shared/shoppingProducts';
import type { ClothingItem } from '../types/ClothingItem';
import type { UserProfilePreferences } from '../types/UserProfilePreferences';
import { generateShoppingRecommendations, getItemCategory } from './shoppingRecommendationScoring';
import { productOptionToShoppingProduct } from './productRecommendations';
import { resolveItemImage } from './resolveItemImage';

export const visualSearchEnabled = () => process.env.EXPO_PUBLIC_VISUAL_SEARCH_ENABLED === 'true';
export type VisualSource = { uri: string; label: string; category?: string; price?: number; currency?: string; instruction?: string };
let selected: { uid: string; source: VisualSource } | undefined;
export function setVisualSource(source?: VisualSource) { selected = source && auth.currentUser ? { uid: auth.currentUser.uid, source } : undefined; }
export function takeVisualSource() { const value = selected; selected = undefined; return value?.uid === auth.currentUser?.uid ? value?.source : undefined; }
export function visualSourceForItem(item: Partial<ClothingItem>): VisualSource | undefined {
  const uri = resolveItemImage(item, { log: false }).uri;
  const category = getItemCategory(item);
  return uri ? { uri, label: item.name || 'Closet item', category } : undefined;
}
export function visualSourceForProduct(product: ProductOption, cheaper = false): VisualSource | undefined {
  return product.imageUrl ? { uri: product.imageUrl, label: product.title, category: product.category, price: product.price, currency: product.currency,
    ...(cheaper && typeof product.price === 'number' && product.price > 0.01 ? { instruction: `under ${Math.floor((product.price - 0.01) * 100) / 100}` } : {}) } : undefined;
}
export type PreparedVisualImage = { uri: string; base64: string; width: number; height: number; digest: string };
export type CropRect = { originX: number; originY: number; width: number; height: number };
export async function prepareVisualImage(uri: string, crop?: CropRect): Promise<PreparedVisualImage> {
  let download: string | undefined;
  let output: string | undefined;
  try {
    if (/^https?:\/\//.test(uri)) {
      download = `${FileSystem.cacheDirectory}visual-${Crypto.randomUUID()}.img`;
      await FileSystem.downloadAsync(uri, download); uri = download;
    }
    const result = await ImageManipulator.manipulateAsync(uri, crop ? [{ crop }] : [], { format: ImageManipulator.SaveFormat.JPEG, compress: 0.82 });
    output = result.uri;
    if (Math.min(result.width, result.height) < 32) throw new Error('Choose a larger image.');
    const resized = Math.max(result.width, result.height) > 1024 ? await ImageManipulator.manipulateAsync(result.uri,
      [{ resize: result.width >= result.height ? { width: 1024 } : { height: 1024 } }], { format: ImageManipulator.SaveFormat.JPEG, compress: 0.82 }) : result;
    if (resized.uri !== output) { await FileSystem.deleteAsync(output, { idempotent: true }); output = resized.uri; }
    const base64 = await FileSystem.readAsStringAsync(resized.uri, { encoding: FileSystem.EncodingType.Base64 });
    if (base64.length > 2796204) throw new Error('This photo is too large. Crop closer to one item.');
    const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, base64);
    return { uri: resized.uri, base64, width: resized.width, height: resized.height, digest };
  } catch { if (output) await FileSystem.deleteAsync(output, { idempotent: true }).catch(() => {}); throw new Error('This photo could not be prepared. Choose another image or crop closer.'); }
  finally {
    if (download) await FileSystem.deleteAsync(download, { idempotent: true }).catch(() => {});
    // The picker makes an app-cache copy; never remove a library asset or closet original.
    if (!download && FileSystem.cacheDirectory && uri.startsWith(FileSystem.cacheDirectory) && uri.includes('/ImagePicker/')) {
      await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    }
  }
}
export async function removeVisualImage(image?: PreparedVisualImage) { if (image) { image.base64 = ''; await FileSystem.deleteAsync(image.uri, { idempotent: true }).catch(() => {}); } }

type Pending = { promise: Promise<VisualSearchResult>; signals: (AbortSignal | undefined)[] };
const pending = new Map<string, Pending>();
const cache = new Map<string, { expires: number; result: VisualSearchResult }>();
let account: string | undefined;
export function clearVisualSearchSession() { pending.clear(); cache.clear(); selected = undefined; }
onAuthStateChanged(auth, user => { if (account !== user?.uid) { clearVisualSearchSession(); account = user?.uid; } });
export async function searchVisualImage(image: PreparedVisualImage, raw: Partial<VisualSearchIntent>, accepted: boolean, signal?: AbortSignal) {
  if (!visualSearchEnabled()) throw new Error('Photo search is temporarily unavailable.');
  const uid = auth.currentUser?.uid;
  if (!uid || !accepted) throw new Error('Confirm sharing this image before searching.');
  await requireClientAiConsent();
  if (signal?.aborted || auth.currentUser?.uid !== uid) throw new Error('Search cancelled.');
  const intent = parseVisualIntent(raw), key = `${uid}:${image.digest}:${JSON.stringify(intent)}`;
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return { ...cached.result, cacheHit: true };
  let request = pending.get(key);
  if (!request) {
    const entry: Pending = { signals: [signal], promise: Promise.resolve(null as never) };
    entry.promise = (async () => {
      await new Promise(resolve => setTimeout(resolve, 300));
      if (entry.signals.every(s => s?.aborted) || auth.currentUser?.uid !== uid) throw new Error('Search cancelled.');
      await requireClientAiConsent();
      const call = httpsCallable(getFunctions(app, 'us-central1'), 'searchVisualProducts', { timeout: 65000 });
      const response = (await call({ ...intent, base64Image: image.base64, sharingVersion: VISUAL_SHARING_VERSION })).data as VisualSearchResult;
      await requireClientAiConsent();
      if (auth.currentUser?.uid !== uid || entry.signals.every(s => s?.aborted)) throw new Error('Search cancelled.');
      if (cache.size >= 5) cache.delete(cache.keys().next().value!);
      cache.set(key, { expires: Date.now() + 60_000, result: response });
      return response;
    })().finally(() => { if (pending.get(key) === entry) pending.delete(key); });
    request = entry; pending.set(key, entry);
  } else request.signals.push(signal);
  const result = await request.promise;
  if (signal?.aborted) throw new Error('Search cancelled.');
  return result;
}
// Provider result order is the visual-relevance signal. Personalization can only
// reorder adjacent groups of three, never promote an unrelated tail result above
// the first visual group. No synthetic similarity percentage is created.
export function rankVisualProducts(products: ProductOption[], profile?: Partial<UserProfilePreferences>, wardrobe: Partial<ClothingItem>[] = [], intent?: VisualSearchIntent) {
  const recommendations = generateShoppingRecommendations({ shoppingProducts: products.map(p => productOptionToShoppingProduct(p)),
    profilePreferences: profile, wardrobeItems: wardrobe, context: { sourceSurface: 'item', allowOwnedDuplicates: true, currency: intent?.currency } });
  const ranking = new Map(recommendations.map((c, i) => [c.product.id, i]));
  return products.filter(p => ranking.has(p.id)).sort((a,b) => Math.floor(products.indexOf(a) / 3) - Math.floor(products.indexOf(b) / 3) || ranking.get(a.id)! - ranking.get(b.id)!);
}
