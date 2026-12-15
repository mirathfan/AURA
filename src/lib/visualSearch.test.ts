import { httpsCallable } from 'firebase/functions';
import { auth } from './firebase';
import { requireClientAiConsent } from '../privacy/consentClient';
import { manipulateAsync } from 'expo-image-manipulator';
import { deleteAsync } from 'expo-file-system/legacy';
import { clearVisualSearchSession, searchVisualImage, rankVisualProducts, prepareVisualImage, removeVisualImage, visualSourceForItem, visualSourceForProduct } from './visualSearch';
import { matchesVisualIntent, parseVisualIntent } from '../../shared/visualSearch';
import type { ProductOption } from '../../shared/shoppingProducts';
jest.mock('firebase/functions', () => ({ getFunctions: jest.fn(), httpsCallable: jest.fn() }));
jest.mock('firebase/auth', () => ({ onAuthStateChanged: jest.fn() }));
jest.mock('./firebase', () => ({ app: {}, auth: { currentUser: { uid: 'owner' } } }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'fixture', CryptoDigestAlgorithm: { SHA256: 'sha256' }, digestStringAsync: jest.fn().mockResolvedValue('hash') }));
jest.mock('expo-file-system/legacy', () => ({ cacheDirectory: 'file:///cache/', downloadAsync: jest.fn(), deleteAsync: jest.fn().mockResolvedValue(undefined), readAsStringAsync: jest.fn().mockResolvedValue('Ynl0ZXM='), EncodingType: { Base64: 'base64' } }));
jest.mock('expo-image-manipulator', () => ({ manipulateAsync: jest.fn().mockResolvedValue({ uri: 'file:///cache/reencoded.jpg', width: 480, height: 600 }), SaveFormat: { JPEG: 'jpeg' } }));
jest.mock('./productRecommendations', () => ({ productOptionToShoppingProduct: (p: any) => ({ ...p, url: p.productUrl }) }));
jest.mock('../privacy/consentClient', () => ({ requireClientAiConsent: jest.fn().mockResolvedValue(undefined) }));
const call = jest.fn();
const image = { uri: 'file:///cache/image.jpg', base64: 'Ynl0ZXM=', width: 480, height: 600, digest: 'digest' };
const product: ProductOption = { id: 'first', title: 'Black leather jacket', brand: 'Fixture', merchant: 'example.test', productUrl: 'https://example.test/item', price: 40, currency: 'USD', colours: ['Black'], category: 'outerwear', source: 'live', tier: 'budget', affiliateEligible: false };
beforeEach(() => { jest.clearAllMocks(); clearVisualSearchSession(); Object.assign(auth, { currentUser: { uid: 'owner' } }); process.env.EXPO_PUBLIC_VISUAL_SEARCH_ENABLED='true'; (requireClientAiConsent as jest.Mock).mockResolvedValue(undefined); (httpsCallable as jest.Mock).mockReturnValue(call); call.mockResolvedValue({ data: { products: [product], cacheHit: false, status: 'ready', latencyMs: 20 } }); });
test('selecting and preparing an image never starts provider or AI search', async () => { const prepared=await prepareVisualImage(image.uri); expect(manipulateAsync).toHaveBeenCalledWith(image.uri,[],expect.objectContaining({format:'jpeg'})); expect(call).not.toHaveBeenCalled(); await removeVisualImage(prepared); expect(prepared.base64).toBe(''); expect(deleteAsync).toHaveBeenCalled(); });
test('crop sends only selected pixels to local preparation', async () => { const crop={originX:20,originY:30,width:200,height:300}; await prepareVisualImage(image.uri,crop); expect(manipulateAsync).toHaveBeenCalledWith(image.uri,[{crop}],expect.anything()); });
test('per-image consent denied prevents a request', async () => { await expect(searchVisualImage(image,{},false)).rejects.toThrow('Confirm'); expect(call).not.toHaveBeenCalled(); });
test('revoked consent blocks even a previously cached response', async () => { await searchVisualImage(image,{},true); (requireClientAiConsent as jest.Mock).mockRejectedValue(new Error('withdrawn')); await expect(searchVisualImage(image,{},true)).rejects.toThrow('withdrawn'); expect(call).toHaveBeenCalledTimes(1); });
test('cancel before dispatch sends nothing', async () => { const controller=new AbortController(); const result=searchVisualImage(image,{},true,controller.signal); controller.abort(); await expect(result).rejects.toThrow('cancelled'); expect(call).not.toHaveBeenCalled(); });
test('duplicate taps coalesce and detail/back session reuse is free', async () => { await Promise.all([searchVisualImage(image,{},true),searchVisualImage(image,{},true)]); expect(call).toHaveBeenCalledTimes(1); expect((await searchVisualImage(image,{},true)).cacheHit).toBe(true); expect(call).toHaveBeenCalledTimes(1); });
test('one cancelled subscriber does not cancel another intentional search', async () => { const controller=new AbortController(); const a=searchVisualImage(image,{},true,controller.signal); const b=searchVisualImage(image,{},true); setTimeout(()=>controller.abort(),20); await expect(a).rejects.toThrow('cancelled'); await expect(b).resolves.toHaveProperty('products'); expect(call).toHaveBeenCalledTimes(1); });
test('cross-user requests do not reuse another account results', async () => { await searchVisualImage(image,{},true); Object.assign(auth,{currentUser:{uid:'second'}}); await searchVisualImage(image,{},true); expect(call).toHaveBeenCalledTimes(2); });
test('outgoing payload contains image bytes but no private source URL, profile or user ID', async () => { await searchVisualImage(image,{instruction:'wider legs'},true); const payload=call.mock.calls[0][0]; expect(payload.base64Image).toBe(image.base64); expect(JSON.stringify(payload)).not.toMatch(/file:|owner|token=|image_url|profile/); });
test('instruction editing requires a new explicit call; no code calls on keystroke', async () => { parseVisualIntent({instruction:'under $50'}); expect(call).not.toHaveBeenCalled(); });
test('cheap alternative uses a strictly lower price in the same currency', () => { expect(visualSourceForProduct({...product,imageUrl:'https://example.test/photo'},true)?.instruction).toBe('under 39.99'); });
test('deterministic price, color and brand exclusions enforce explicit constraints', () => { expect(parseVisualIntent({instruction:'black under $50, not Zara'})).toMatchObject({maxPrice:50,color:'black',excludeBrands:['Zara']}); expect(matchesVisualIntent(product,parseVisualIntent({instruction:'white under $30'}))).toBe(false); expect(matchesVisualIntent(product,parseVisualIntent({brand:'Other'}))).toBe(false); });
test('unknown sizes remain unknown and no similarity percentage is invented', () => { const result=rankVisualProducts([product],{},[]); expect(result[0].sizesAvailable).toBeUndefined(); expect(result[0]).not.toHaveProperty('similarity'); });
test('generic preferences cannot lift the last visual group over the first', () => { const products=Array.from({length:9},(_,i)=>({...product,id:String(i),brand:i===8?'Favourite':`Brand ${i}`,title:`Jacket ${i}`})); const result=rankVisualProducts(products,{preferredBrands:['Favourite']},[]); expect(result.slice(0,3).map(p=>Number(p.id)).every(i=>i<3)).toBe(true); });

test('picker cache copies are removed after preparation without deleting the prepared review image', async () => {
  await prepareVisualImage('file:///cache/ImagePicker/copied-photo.png');
  expect(deleteAsync).toHaveBeenCalledWith('file:///cache/ImagePicker/copied-photo.png', { idempotent: true });
  expect(deleteAsync).not.toHaveBeenCalledWith('file:///cache/reencoded.jpg', expect.anything());
});

test('plain cheaper instruction respects source price, profile ceiling and currency', () => {
  expect(parseVisualIntent({instruction: 'cheaper'}).maxPrice).toBeUndefined();
  expect(parseVisualIntent({instruction: 'find cheaper',currency: 'USD'}, {price: 50,currency: 'USD'}).maxPrice).toBe(49.99);
  expect(parseVisualIntent({instruction: 'cheaper',maxPrice: 30,currency: 'USD'}, {price: 50,currency: 'USD'}).maxPrice).toBe(30);
  expect(parseVisualIntent({instruction: 'cheaper',currency: 'USD'}, {price: 50,currency: 'GBP'}).maxPrice).toBeUndefined();
});

test('closet category aliases reuse canonical wardrobe mapping', () => {
  expect(visualSourceForItem({category: 'Tops', name: 'Shirt', photoUrl: 'https://example.test/shirt.jpg'})?.category).toBe('tops');
});
