import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { analyzeWardrobe, type WardrobeDismissal, type WardrobeGapInsight } from '../shared/wardrobeAnalysis';
import AuraInsightsDashboard, { type InsightPeriodKey } from '../src/components/insights/AuraInsightsDashboard';
import ShopOptionsSheet from '../src/components/shop/ShopOptionsSheet';
import { useAuth } from '../src/hooks/useAuth';
import { listenToItems } from '../src/lib/items';
import { saveWardrobeInsightDismissal, subscribeUserProfilePreferences } from '../src/lib/userProfile';
import { getPersonalizedShoppingRecommendationBundle } from '../src/lib/productRecommendations';
import { shoppingGapFromInsight } from '../src/lib/shoppingWardrobeGaps';
import { suggestionFromWardrobeGap } from '../src/lib/wardrobeSuggestions';
import { safeGoBack } from '../src/lib/navigation';
import type { ClothingItem } from '../src/types/ClothingItem';
import type { ShoppingRecommendationCandidate } from '../src/types/shoppingRecommendations';
import type { UserProfilePreferences } from '../src/types/UserProfilePreferences';
import { addDays, toDayKey } from '../src/utils/date';
import { subscribeOutfitsInRange, type DailyOutfitRecord } from '../src/utils/dailyOutfits';
type Data = { uid: string; items: ClothingItem[]; prefs: UserProfilePreferences | null; history: DailyOutfitRecord[]; loaded: boolean; complete: boolean };
const empty = (uid: string): Data => ({ uid, items: [], prefs: null, history: [], loaded: false, complete: false });
export default function InsightsScreen() {
  const { user } = useAuth(); const uid = user?.uid || '';
  const [data, setData] = useState<Data>(() => empty(uid)); const [period, setPeriod] = useState<InsightPeriodKey>('90d');
  const [gap, setGap] = useState<WardrobeGapInsight | null>(null); const [preparing, setPreparing] = useState<string | null>(null);
  const [products, setProducts] = useState<ShoppingRecommendationCandidate[]>([]); const [nextPage, setNextPage] = useState<string>();
  const [saved, setSaved] = useState<string[]>([]); const [dismissed, setDismissed] = useState<string[]>([]); const generation = useRef(0);
  const scoped = data.uid === uid ? data : empty(uid); const dayKey = toDayKey(new Date());
  useEffect(() => {
    setData(empty(uid)); setGap(null); setProducts([]); generation.current++;
    if (!uid) { router.replace("/(auth)/welcome"); return; }
    let active = true; const requests = generation;
    const update = (patch: Partial<Data>) => { if (active) setData((old) => ({ ...(old.uid === uid ? old : empty(uid)), ...patch })); };
    const stopItems = listenToItems(uid, (items, meta) => update({ items, loaded: true, complete: meta?.source === 'firestore' && !meta.truncated }), { status: 'ALL', maxItems: 1000, onError: () => { update({ loaded: true, complete: false }); Alert.alert('Insights', 'Unable to load your full wardrobe. Showing available information.'); } });
    const stopProfile = subscribeUserProfilePreferences(uid, (prefs) => update({ prefs }));
    return () => { active = false; requests.current++; stopItems(); stopProfile(); };
  }, [uid]);
  useEffect(() => {
    if (!uid) return;
    let active = true; const startKey = period === 'all' ? '1970-01-01' : toDayKey(addDays(new Date(), -(period === '30d' ? 29 : 89)));
    const stop = subscribeOutfitsInRange(uid, startKey, dayKey, (records) => { if (active) setData((old) => ({ ...(old.uid === uid ? old : empty(uid)), history: Object.values(records).filter((r): r is DailyOutfitRecord => !!r) })); });
    return () => { active = false; stop(); };
  }, [uid, period, dayKey]);
  const analysis = useMemo(() => analyzeWardrobe({ userId: uid || undefined, items: scoped.items, preferences: scoped.prefs, history: scoped.history, now: new Date(`${dayKey}T12:00:00`).getTime(), inventoryComplete: scoped.complete }), [uid, scoped.items, scoped.prefs, scoped.history, scoped.complete, dayKey]);
  useEffect(() => {
    generation.current++; setPreparing(null); setGap(null); setProducts([]);
  }, [analysis.fingerprint]);
  const suggestion = useMemo(() => gap ? suggestionFromWardrobeGap(gap) : null, [gap]);
  const ask = (prompt: string, id?: string) => router.push({ pathname: '/(tabs)/ai', params: { prompt, promptKey: String(Date.now()), requiredItemIds: id || "", requiredItemId: "" } });
  async function shop(selected: WardrobeGapInsight) {
    if (!uid || !analysis.shoppingAllowed || !analysis.gaps.some((g) => g.id === selected.id && g.evidenceKey === selected.evidenceKey) || preparing) return;
    const request = ++generation.current; setPreparing(selected.id);
    try {
      const result = await getPersonalizedShoppingRecommendationBundle({ wardrobeItems: scoped.items, inventoryComplete: scoped.complete, profilePreferences: scoped.prefs, wardrobeGaps: [shoppingGapFromInsight(selected)], suggestion: suggestionFromWardrobeGap(selected), context: { sourceSurface: 'insights', limit: 12 }, limit: 12 });
      if (request !== generation.current) return;
      setProducts(result.recommendations); setNextPage(result.nextPageToken); setSaved(result.savedProductIds); setDismissed(result.dismissedProductIds); setGap(selected);
    } catch { if (request === generation.current) Alert.alert('Options unavailable', 'Please try again when you want to explore.'); }
    finally { if (request === generation.current) setPreparing(null); }
  }
  async function dismiss(selected: WardrobeGapInsight, kind: WardrobeDismissal['kind']) {
    if (!uid) return;
    try { await saveWardrobeInsightDismissal(uid, { id: selected.id, evidenceKey: selected.evidenceKey, kind, at: Date.now() }); }
    catch { Alert.alert('Feedback not saved', 'Please try again.'); }
  }
  return <>
    <AuraInsightsDashboard onPurchaseHistory={() => router.push("/purchase-history")} insights={analysis} loading={!scoped.loaded} period={period} onPeriodChange={setPeriod} preparingShoppingGapId={preparing} onBack={() => safeGoBack('/')} onStyleItem={(id) => { const item = analysis.items.find((i) => i.id === id); if (item) ask(`Rediscover ${item.name} from my wardrobe. Build an outfit around it using only owned pieces.`, id); }} onViewItem={(id) => router.push({ pathname: '/(tabs)/item/[id]', params: { id } })} onAskAura={ask} onShopGap={shop} onDismissGap={dismiss} />
    <ShopOptionsSheet visible={!!gap && data.uid === uid} suggestion={suggestion} userId={uid} sourceScreen="insights" shoppingRecommendations={products} nextPageToken={nextPage} savedShoppingProductIds={saved} dismissedShoppingProductIds={dismissed}
      onLoadNextPage={gap ? (pageToken, signal) => getPersonalizedShoppingRecommendationBundle({ wardrobeItems: scoped.items, inventoryComplete: scoped.complete, profilePreferences: scoped.prefs, wardrobeGaps: [shoppingGapFromInsight(gap)], suggestion, pageToken, signal, context: { sourceSurface: 'insights', limit: 12 }, limit: 12 }) : undefined}
      onShoppingFeedbackRecorded={(feedback) => { if (feedback.action === 'dismissed') { setDismissed((old) => [...new Set([...old, feedback.productId])]); setProducts((old) => old.filter((p) => p.product.id !== feedback.productId)); } if (feedback.action === 'saved' || feedback.action === 'purchased') setSaved((old) => [...new Set([...old, feedback.productId])]); }}
      onDismiss={() => { generation.current++; setGap(null); setProducts([]); setPreparing(null); }} />
  </>;
}
