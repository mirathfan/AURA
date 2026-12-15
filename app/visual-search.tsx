import { useWishlist, savedWishlistProduct, toggleWishlistProduct } from "@/src/lib/wishlist";
import { productAvailabilityLabel, productPriceLabel } from "@/shared/productOffer";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { SafeScreen } from '@/src/components/SafeScreen';
import AuraBackButton from '@/src/components/ui/AuraBackButton';
import { AuraCard } from '@/src/components/ui/AuraPrimitives';
import { AuraButton, AuraText } from '@/src/components/ui/auraStylePrimitives';
import { AuraSkeleton } from '@/src/components/ui/AuraSkeleton';
import { useAppTheme } from '@/src/hooks/useAppTheme';
import { useAuth } from '@/src/contexts/AuthContext';
import { useAiConsent } from '@/src/privacy/AiConsentProvider';
import { isAiLocallyBlocked } from '@/src/privacy/consentClient';
import { listenToItems } from '@/src/lib/items';
import { loadUserProfilePreferences } from '@/src/lib/userProfile';
import { buildShoppingSearchInput, currentShoppingProductUrl } from '@/src/lib/shoppingDiscovery';
import { formatMoney } from '@/src/lib/currency';
import { clearVisualSearchSession, takeVisualSource, prepareVisualImage, removeVisualImage, searchVisualImage, rankVisualProducts, visualSearchEnabled, visualSourceForItem, visualSourceForProduct, type VisualSource, type PreparedVisualImage, type CropRect } from '@/src/lib/visualSearch';
import { parseVisualIntent } from '@/shared/visualSearch';
import type { ProductOption } from '@/shared/shoppingProducts';
import type { ClothingItem } from '@/src/types/ClothingItem';
import type { UserProfilePreferences } from '@/src/types/UserProfilePreferences';
import VisualCropEditor from '@/src/components/shop/VisualCropEditor';

export default function VisualSearchScreen() {
  const { colors } = useAppTheme(), { user } = useAuth(), consent = useAiConsent();
  const [initial] = useState(takeVisualSource);
  const scroll = useRef<ScrollView>(null), offset = useRef(0), resultsOffset = useRef(0);
  const top = () => requestAnimationFrame(() => scroll.current?.scrollTo({ y: 0, animated: false }));
  const [source, setSource] = useState<VisualSource | undefined>(initial);
  const [image, setImage] = useState<PreparedVisualImage>();
  const imageRef = useRef<PreparedVisualImage | undefined>(undefined);
  const alive = useRef(true), sequence = useRef(0), controller = useRef<AbortController | undefined>(undefined);
  const [instruction, setInstruction] = useState(initial?.instruction ?? '');
  const [accepted, setAccepted] = useState(false), [busy, setBusy] = useState(false), [preparing, setPreparing] = useState(false);
  const [crop, setCrop] = useState(false), [closet, setCloset] = useState(false), [error, setError] = useState('');
  const [products, setProducts] = useState<ProductOption[]>([]), [searched, setSearched] = useState(false);
  const [detail, setDetail] = useState<ProductOption>(), [saving, setSaving] = useState(false);
  const wishlist = useWishlist();
  const [items, setItems] = useState<ClothingItem[]>([]), [profile, setProfile] = useState<UserProfilePreferences>();
  const [brand, setBrand] = useState(''), [size, setSize] = useState(''), [price, setPrice] = useState('');
  const [submitted, setSubmitted] = useState('');
  const uidRef = useRef(user?.uid); uidRef.current = user?.uid;
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; controller.current?.abort(); void removeVisualImage(imageRef.current); };
  }, []);
  useEffect(() => {
    if (!user?.uid) return;
    const uid = user.uid;
    void loadUserProfilePreferences(uid).then(p => { if (alive.current && uidRef.current === uid) setProfile(p); }).catch(() => { if (alive.current) setError("Preferences could not be loaded. Please reopen photo search."); });
    return listenToItems(uid, data => setItems(data as ClothingItem[]));
  }, [user?.uid]);
  const previousUser = useRef(user?.uid);
  useEffect(() => {
    if (previousUser.current !== user?.uid || (consent.confirmed && !consent.approved)) {
      sequence.current++; controller.current?.abort(); clearVisualSearchSession(); setItems([]); setProfile(undefined); setInstruction(''); setAccepted(false); setProducts([]); setDetail(undefined); setBusy(false);
      void removeVisualImage(imageRef.current); imageRef.current = undefined; setImage(undefined); setSource(undefined);
    }
    previousUser.current = user?.uid;
  }, [user?.uid, consent.approved, consent.confirmed]);
  async function selectSource(next: VisualSource, area?: CropRect) {
    const run = ++sequence.current; controller.current?.abort(); setBusy(false); setPreparing(true); setError(''); setAccepted(false);
    try {
      const prepared = await prepareVisualImage(next.uri, area);
      if (!alive.current || sequence.current !== run) { await removeVisualImage(prepared); return; }
      await removeVisualImage(imageRef.current); imageRef.current = prepared; setImage(prepared); setSource(next); setProducts([]); setSearched(false);
      setDetail(undefined); setCloset(false); setCrop(false); top(); setBrand(''); setSize(''); setPrice('');
    } catch { if (alive.current && sequence.current === run) setError('This photo could not be prepared. Please choose another photo.'); }
    finally { if (alive.current && sequence.current === run) setPreparing(false); }
  }
  useEffect(() => { if (initial) void selectSource(initial); /* Initial route selection only; no search on mount. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function pick(camera: boolean) {
    controller.current?.abort();
    try {
      const permission = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { setError(camera ? 'Allow camera access in Settings to take a photo.' : 'Allow photo access in Settings to choose a photo.'); return; }
      const result = camera ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: false, allowsMultipleSelection: false });
      if (!result.canceled && result.assets[0]) { setInstruction(''); await selectSource({ uri: result.assets[0].uri, label: 'Selected photo' }); }
    } catch { setError('The photo picker is unavailable. Try choosing a closet item.'); }
  }
  const defaults = buildShoppingSearchInput(profile);
  const intent = parseVisualIntent({ instruction, category: source?.category, maxPrice: profile?.shoppingMaxPrice ?? undefined, country: defaults.country, currency: defaults.currency }, source);
  async function search() {
    if (!image || busy || preparing || !accepted || !consent.approved) return;
    Keyboard.dismiss(); setError(''); setBusy(true); setDetail(undefined); setBrand(''); setSize(''); setPrice('');
    const active = new AbortController(); controller.current?.abort(); controller.current = active;
    try {
      const result = await searchVisualImage(image, intent, accepted, active.signal);
      if (!alive.current || active.signal.aborted) return;
      setProducts(rankVisualProducts(result.products, profile, items, intent)); setSearched(true); setSubmitted(instruction);
    } catch (e) { if (alive.current && !active.signal.aborted) setError(String((e as Error).message).replace(/^Firebase:\s*/, '').slice(0, 180)); }
    finally { if (alive.current && controller.current === active) setBusy(false); }
  }
  const visible = useMemo(() => products.filter(p => (!brand || p.brand === brand) && (!size || p.sizesAvailable?.includes(size)) && (!price || (typeof p.price === 'number' && p.price <= Number(price)))), [products, brand, size, price]);
  const brands = [...new Set(products.map(p => p.brand).filter(Boolean))], sizes = [...new Set(products.flatMap(p => p.sizesAvailable ?? []))];
  const textStyle = { color: colors.textSecondary, fontSize: 14, lineHeight: 20 };
  const field = [styles.field, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceSoft }];
  const back = () => { if (detail) { setDetail(undefined); requestAnimationFrame(() => scroll.current?.scrollTo({ y: resultsOffset.current, animated: false })); } else if (crop) setCrop(false); else if (closet) setCloset(false); else { controller.current?.abort(); router.back(); } };
  async function openMerchant(product: ProductOption) {
    if (saving) return; setSaving(true); setError('');
    try { const url = await currentShoppingProductUrl(product, fresh => { setDetail(fresh); setProducts(list => list.map(p => p.id === fresh.id ? fresh : p)); }); if (alive.current) await Linking.openURL(url); }
    catch { setError('The current offer is unavailable. Please try another item.'); }
    finally { if (alive.current) setSaving(false); }
  }
  async function save(product: ProductOption) {
    if (saving) return; setSaving(true);
    try { await toggleWishlistProduct(wishlist.items, product); }
    catch { setError('This item could not be saved. Please try again.'); }
    finally { if (alive.current) setSaving(false); }
  }
  const blocked = !visualSearchEnabled() || !user || !consent.approved || isAiLocallyBlocked(user.uid);
  return <SafeScreen includeBottomInset={false}>
    <View style={[styles.header, { borderBottomColor: colors.border }]}><AuraBackButton onPress={back} accessibilityLabel={detail ? 'Back to visual results' : 'Close photo search'} /><AuraText variant="heading" style={{ fontSize: 23 }}>{detail ? 'Product details' : crop ? 'Choose one garment' : 'Find Similar'}</AuraText></View>
    <ScrollView scrollEnabled={!crop} ref={scroll} onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={100} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      {error ? <Text accessibilityRole="alert" style={textStyle}>{error}</Text> : null}
      {blocked ? <AuraCard><Text style={textStyle}>{!visualSearchEnabled() ? 'Photo search is not available yet.' : 'Review Privacy & AI before sharing a photo. Your closet remains available.'}</Text><AuraButton label="Review privacy" variant="tertiary" onPress={consent.review} /></AuraCard> : detail ? <>
        <AuraCard><Image source={{ uri: detail.imageUrl }} cachePolicy="memory" contentFit="contain" style={{ width: '100%', height: 270 }} /><AuraText variant="section">{detail.title}</AuraText><Text style={textStyle}>{detail.brand} · {detail.merchant}</Text><AuraText variant="section">{productPriceLabel(detail, formatMoney(detail.price ?? 0, detail.currency))}</AuraText><Text style={textStyle}>{[detail.colours?.join(', '), detail.material, detail.fit].filter(Boolean).join(' · ')}</Text><Text style={textStyle}>{detail.sizesAvailable?.length ? `Listed sizes: ${detail.sizesAvailable.join(', ')}${detail.sizeRegion ? ` (${detail.sizeRegion})` : ''}` : 'Size availability is not provided. Check with the retailer.'}</Text><Text style={textStyle}>Visually similar alternative. {productAvailabilityLabel(detail)}. Check the retailer for current price and size.</Text></AuraCard>
        <AuraButton label="View at retailer" disabled={saving} onPress={() => void openMerchant(detail)} />
        <AuraButton label={savedWishlistProduct(wishlist.items, detail) ? 'Remove from wishlist' : 'Save product'} disabled={saving} variant="secondary" onPress={() => void save(detail)} />
        <AuraButton label="Similar products" variant="tertiary" onPress={() => { const next = visualSourceForProduct(detail); if (next) { setInstruction(''); void selectSource(next); } }} />
        {typeof detail.price === 'number' && detail.price > 0.01 && detail.currency === defaults.currency ? <AuraButton label="Find cheaper alternatives" variant="tertiary" onPress={() => { const next = visualSourceForProduct(detail, true); if (next) { setInstruction(next.instruction ?? ''); void selectSource(next); } }} /> : null}
      </> : crop && image ? <VisualCropEditor image={image} onCancel={() => setCrop(false)} onApply={area => void selectSource({ ...source!, uri: image.uri }, area)} /> : closet ? <>
        <Text style={textStyle}>Choose a garment to review before searching.</Text>
        {items.map(item => { const next = visualSourceForItem(item); return next ? <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${next.label}`} key={item.id} onPress={() => { setInstruction(''); void selectSource(next); }}><AuraCard style={styles.closetRow}><Image source={{ uri: next.uri }} cachePolicy="memory" contentFit="contain" style={{ width: 64, height: 70 }} /><Text style={[textStyle, { flex: 1 }]}>{next.label}</Text></AuraCard></Pressable> : null; })}
        {!items.length ? <Text style={textStyle}>Your closet is empty. Choose a photo instead.</Text> : null}
      </> : <>
        <Text style={textStyle}>Find pieces with a similar look. Start with a single garment, accessory, or a crop from an outfit.</Text>
        <View style={styles.row}><AuraButton label="Photo library" iconLeft="images-outline" variant="secondary" size="compact" disabled={preparing || busy} onPress={() => void pick(false)} /><AuraButton label="Camera" iconLeft="camera-outline" variant="secondary" size="compact" disabled={preparing || busy} onPress={() => void pick(true)} /><AuraButton label="My closet" variant="tertiary" size="compact" disabled={preparing || busy} onPress={() => setCloset(true)} /></View>
        {preparing ? <ActivityIndicator accessibilityLabel="Preparing selected photo" color={colors.ctaCream} /> : image ? <AuraCard style={{ gap: 12 }}>
          <Image source={{ uri: image.uri }} cachePolicy="memory" contentFit="contain" style={{ width: '100%', height: searched ? 100 : 210 }} accessibilityLabel="Selected garment for visual search" />
          <Text style={textStyle} numberOfLines={2}>{source?.label}</Text>
          <AuraButton label="Crop to one garment" iconLeft="crop-outline" variant="tertiary" size="compact" disabled={busy} onPress={() => { setCrop(true); top(); }} />
        </AuraCard> : null}
        {image ? <>
          <Text style={textStyle}>What would you change? (optional)</Text>
          <TextInput accessibilityLabel="Visual search instructions" placeholder="Same style, but black and under $50" placeholderTextColor={colors.textMuted} style={field} value={instruction} maxLength={180} onChangeText={setInstruction} returnKeyType="done" />
          <Text style={[textStyle, { fontSize: 12 }]}>Try a different colour, fit, material or brand. Your currency is {defaults.currency}.</Text>
          <Pressable accessibilityRole="checkbox" accessibilityLabel="Allow sharing this selected image" accessibilityState={{ checked: accepted }} disabled={busy} onPress={() => setAccepted(v => !v)} style={[styles.consent, { borderColor: accepted ? colors.ctaCream : colors.border }]}>
            <Text style={[textStyle, { color: colors.text }]}>{accepted ? '✓ ' : '○ '}Allow this selected image and search instructions to be sent to Channel3 when I search.</Text>
          </Pressable>
          {!searched ? <Text style={[textStyle, { fontSize: 12 }]}>Only the reviewed image is shared, with location metadata removed. Your closet links and profile stay private. Cancel before Search to send nothing. Channel3 may retain query images, use them for model training, and share query data with merchants. Keep faces and personal details out of the crop. Already sent images cannot be recalled.</Text> : null}
          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://channel3.ai/privacy')}><Text style={[textStyle, { textDecorationLine: 'underline' }]}>Image sharing privacy</Text></Pressable>
          <AuraButton label={busy ? 'Searching…' : searched && instruction !== submitted ? 'Search with changes' : 'Search similar products'} disabled={!accepted || busy || preparing} onPress={() => void search()} />
          {busy ? <><View style={styles.row}><AuraSkeleton width="46%" height={160} /><AuraSkeleton width="46%" height={160} /></View><AuraButton label="Cancel search" variant="tertiary" onPress={() => { controller.current?.abort(); setBusy(false); }} /><Text style={textStyle}>A search already sent may finish.</Text></> : null}
        </> : null}
        {searched && !busy ? <>
          <AuraText variant="section">Similar alternatives</AuraText><Text style={textStyle}>Visual matches first, with your preferences applied. These are alternatives, not verified exact matches.</Text>
          {products.length ? <>
            <TextInput accessibilityLabel="Filter maximum price" placeholder={`Maximum price (${defaults.currency})`} placeholderTextColor={colors.textMuted} keyboardType="decimal-pad" style={field} value={price} onChangeText={setPrice} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={styles.row}>{['', ...brands].map(b => <AuraButton key={b} label={b || 'All brands'} variant={brand === b ? 'secondary' : 'tertiary'} size="compact" onPress={() => setBrand(b)} />)}</View></ScrollView>
            {sizes.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={styles.row}>{['', ...sizes].map(s => <AuraButton key={s} label={s || 'All sizes'} variant={size === s ? 'secondary' : 'tertiary'} size="compact" onPress={() => setSize(s)} />)}</View></ScrollView> : <Text style={textStyle}>Size availability is not provided for these results.</Text>}
          </> : null}
          <View style={styles.grid}>{visible.map(product => <Pressable accessibilityRole="button" accessibilityLabel={`View similar product ${product.title}`} key={product.id} style={{ width: '48%' }} onPress={() => { resultsOffset.current = offset.current; setError(''); setDetail(product); top(); }}><AuraCard padding="sm" style={{ gap: 7 }}><Image source={{ uri: product.imageUrl }} cachePolicy="memory" contentFit="contain" style={{ height: 150, width: '100%' }} /><Text style={[textStyle, { fontSize: 12 }]} numberOfLines={1}>{product.brand}</Text><Text style={[textStyle, { color: colors.text, fontWeight: '600' }]} numberOfLines={2}>{product.title}</Text><Text style={[textStyle, { color: colors.text }]}>{productPriceLabel(product, formatMoney(product.price ?? 0, product.currency))}</Text></AuraCard></Pressable>)}</View>
          {!visible.length ? <AuraCard><Text style={textStyle}>{products.length ? 'No items match these filters. Clear a filter to see more.' : 'No suitable alternatives were found. Try a closer crop or fewer instructions.'}</Text></AuraCard> : null}
        </> : null}
        <AuraButton label="Cancel and close" variant="tertiary" onPress={() => { controller.current?.abort(); router.back(); }} />
      </>}
    </ScrollView>
  </SafeScreen>;
}
const styles = StyleSheet.create({ header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth }, content: { padding: 18, gap: 14, paddingBottom: 48 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, field: { borderWidth: 1, borderRadius: 14, padding: 14, minHeight: 48, fontSize: 15 }, consent: { borderWidth: 1, borderRadius: 14, padding: 14 }, closetRow: { flexDirection: 'row', alignItems: 'center', gap: 14 } });
