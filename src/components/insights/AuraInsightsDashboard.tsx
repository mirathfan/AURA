import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { WardrobeAnalysis, WardrobeDismissal, WardrobeGapInsight } from '../../../shared/wardrobeAnalysis';
import AuraGlassCard from '../aura/AuraGlassCard';
import AuraPressable from '../aura/AuraPressable';
import AuraSubpageHeader from '../ui/AuraSubpageHeader';
import { auraButtonStyle, auraButtonTextStyle, auraTypography } from '../ui/auraStylePrimitives';
import { useAppTheme } from '../../hooks/useAppTheme';
export type InsightPeriodKey = '30d' | '90d' | 'all';
export const INSIGHT_PERIOD_OPTIONS: { key: InsightPeriodKey; label: string }[] = [{ key: '30d', label: '30 days' }, { key: '90d', label: '90 days' }, { key: 'all', label: 'All time' }];
type Props = {
  insights: WardrobeAnalysis; loading?: boolean; period: InsightPeriodKey; preparingShoppingGapId?: string | null;
  onPurchaseHistory?: () => void;
  onPeriodChange: (period: InsightPeriodKey) => void; onBack: () => void;
  onStyleItem: (id: string) => void; onViewItem: (id: string) => void; onAskAura: (prompt: string) => void;
  onShopGap: (gap: WardrobeGapInsight) => void; onDismissGap: (gap: WardrobeGapInsight, kind: WardrobeDismissal['kind']) => void;
};
function label(value: string) { return value.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()); }
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useAppTheme();
  return <AuraGlassCard contentStyle={styles.card}><Text style={[auraTypography.sectionTitle, { color: colors.text }]}>{title}</Text>{children}</AuraGlassCard>;
}
function Action({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useAppTheme();
  return <AuraPressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} disabled={disabled} style={[auraButtonStyle(colors, 'secondary'), styles.action]}><Text style={auraButtonTextStyle(colors, 'secondary')}>{title}</Text></AuraPressable>;
}
export default function AuraInsightsDashboard(props: Props) {
  const { colors } = useAppTheme(); const a = props.insights;
  const [expanded, setExpanded] = useState<string | null>(null); const [details, setDetails] = useState(false);
  const textStyle = [auraTypography.bodySecondary, { color: colors.textSecondary }];
  const name = (id: string) => a.items.find((i) => i.id === id)?.name || 'Owned piece';
  const ranked = Object.entries(a.combinations.perItem).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 2);
  return <View style={[styles.screen, { backgroundColor: colors.background }]}>
    <AuraSubpageHeader title="Wardrobe insights" eyebrow="YOUR CLOSET" onBack={props.onBack} subtitle="Make more of what you own" />
    {props.loading ? <ActivityIndicator accessibilityLabel="Loading wardrobe insights" style={{ marginTop: 40 }} color={colors.ctaCream} /> :
      <ScrollView contentContainerStyle={styles.content}>
        {props.onPurchaseHistory && <Action title="Purchase history & cost per wear" onPress={props.onPurchaseHistory} />}
        <Card title={a.inventory.total ? `${a.inventory.total} owned pieces` : 'Start with what you own'}>
          <Text style={textStyle}>{a.inventory.total ? `${a.inventory.ready} ready to wear · ${a.inventory.total - a.inventory.ready} in laundry or needing a wash` : 'Add a few garments to your closet. AURA can then show combinations and specific opportunities using your own pieces.'}</Text>
          {a.inventory.total > 0 && <>
            <Text style={textStyle}>{Object.entries(a.inventory.distributions.category).map(([k, n]) => `${n} ${label(k)}`).join(' · ')}</Text>
            <Text style={textStyle}>Your palette: {Object.entries(a.inventory.distributions.colorFamily).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, n]) => `${label(k)} ${n}`).join(' · ')}</Text>
            <Action title={details ? 'Hide inventory details' : 'Inventory details'} onPress={() => setDetails(!details)} />
            {details && Object.entries(a.inventory.distributions).filter(([key]) => !['category', 'colorFamily'].includes(key)).map(([key, values]) => <Text key={key} style={textStyle}>{label(key)}: {Object.entries(values).map(([k, n]) => `${label(k)} ${n}`).join(' · ')}</Text>)}
          </>}
          {!a.inventoryComplete && <Text style={textStyle}>Showing a partial inventory. Gap suggestions will wait for a complete load.</Text>}
        </Card>
        {a.inventory.total > 0 && <>
          <Card title="Wear more of your wardrobe">
            <Text style={textStyle}>{a.combinations.label}. {a.combinations.readyCount} of these are ready now.</Text>
            <Text style={textStyle}>{a.combinations.method === 'sampled' ? 'This is a bounded sample, not a total or extrapolated estimate.' : 'Counted from complete outfits that pass AURA’s metadata checks.'} Accessories do not multiply the count.</Text>
            {ranked.map(([id, count]) => <View key={id} style={styles.row}><Text style={[textStyle, { flex: 1 }]}>{name(id)} · appears in {count} checked combinations</Text><Action title={`Style ${name(id)}`} onPress={() => props.onStyleItem(id)} /></View>)}
            <Action title="More outfits without buying" onPress={() => props.onAskAura('Give me more outfits from my closet without buying anything.')} />
          </Card>
          <Card title="Rediscover a piece">
            <View style={styles.row}>{INSIGHT_PERIOD_OPTIONS.map((p) => <Action key={p.key} title={p.label} disabled={props.period === p.key} onPress={() => props.onPeriodChange(p.key)} />)}</View>
            <Text style={textStyle}>{a.wear.recordedDays} {a.wear.recordedDays === 1 ? "day" : "days"} with recorded wear · {a.wear.plannedDays} planned days in this period.</Text>
            {a.wear.rediscover.length ? a.wear.rediscover.slice(0, 2).map((entry) => <View key={entry.itemId} style={styles.stack}>
              <Text style={[auraTypography.body, { color: colors.text }]}>{name(entry.itemId)}</Text><Text style={textStyle}>{entry.reason}</Text>
              <View style={styles.row}><Action title={`Style ${name(entry.itemId)}`} onPress={() => props.onStyleItem(entry.itemId)} /><Action title="View garment" onPress={() => props.onViewItem(entry.itemId)} /></View>
            </View>) : <Text style={textStyle}>{a.wear.historyAvailable ? 'No reliable rediscovery signal right now. Recent acquisitions, laundry and off-season pieces are excluded.' : 'Record wears to discover patterns. Missing history does not mean a garment has never been worn.'}</Text>}
            {a.wear.frequent[0] && <Text style={textStyle}>Most recorded: {name(a.wear.frequent[0].itemId)} · {a.wear.frequent[0].recordedWears} recorded {a.wear.frequent[0].recordedWears === 1 ? "wear" : "wears"} in this period.</Text>}
          </Card>
          <Card title="Useful opportunities">
            {!a.gaps.length && <Text style={textStyle}>{a.conclusion === 'insufficient_evidence' ? 'More garment details are needed before suggesting a purchase.' : a.suppressedGapCount ? 'Your feedback is saved. Dismissed suggestions stay hidden while their evidence is unchanged.' : 'No meaningful purchase gap is established. Start with your existing combinations.'}</Text>}
            {a.gaps.slice(0, 3).map((gap) => <View key={gap.id} style={styles.stack}>
              <Text style={[auraTypography.body, { color: colors.text }]}>{gap.garmentType}</Text>
              <Text style={textStyle}>{label(gap.kind)} opportunity · {gap.confidence} confidence</Text><Text style={textStyle}>{gap.reason}</Text>
              <Action title={expanded === gap.id ? 'Hide evidence' : 'Why this suggestion?'} onPress={() => setExpanded(expanded === gap.id ? null : gap.id)} />
              {expanded === gap.id && <View style={styles.stack}>
                {gap.evidence.map((e) => <Text key={e} style={textStyle}>{e}</Text>)}<Text style={textStyle}>{gap.benefit}</Text>
                <Text style={textStyle}>Based on: {gap.itemIds.slice(0, 6).map(name).join(', ')}{gap.itemIds.length > 6 ? ' and other owned pieces' : ''}.</Text>
                <Text style={textStyle}>Confirm you do not already own a suitable piece before exploring.</Text>
                <View style={styles.row}><Action title="Dismiss suggestion" onPress={() => props.onDismissGap(gap, 'dismissed')} /><Action title="I already own this" onPress={() => props.onDismissGap(gap, 'already_owned')} /></View>
                {a.shoppingAllowed && gap.kind !== 'insufficient' && <Action title={props.preparingShoppingGapId === gap.id ? 'Finding options…' : 'Explore this gap'} disabled={!!props.preparingShoppingGapId} onPress={() => props.onShopGap(gap)} />}
              </View>}
            </View>)}
            <Action title="Ask AURA what is missing" onPress={() => props.onAskAura('What is missing from my wardrobe? Use my owned garments as evidence.')} />
          </Card>
          {a.similarities.length > 0 && <Card title="Similar pieces, considered">
            {a.similarities.slice(0, 2).map((pair) => <Text key={pair.itemIds.join('-')} style={textStyle}>{pair.itemIds.map(name).join(' + ')}. {pair.reason}</Text>)}
          </Card>}
          <Card title="Your style signals">
            <Text style={textStyle}>You told AURA: {a.style.explicit.length ? a.style.explicit.join(', ') : 'no explicit style preferences yet'}.</Text>
            <Text style={textStyle}>Owned style tags: {Object.entries(a.style.composition).map(([key, n]) => `${key} ${n}`).join(' · ') || 'unknown'}.</Text>
            <Text style={textStyle}>Recorded wear tags: {Object.entries(a.style.observedWear).map(([key, n]) => `${key} ${n}`).join(' · ') || 'not enough recorded wear'}.</Text><Text style={textStyle}>{a.style.note}</Text>
          </Card>
        </>}
      </ScrollView>}
  </View>;
}
const styles = StyleSheet.create({ screen: { flex: 1 }, content: { padding: 18, paddingBottom: 50, gap: 18 }, card: { padding: 20, gap: 12 }, action: { minHeight: 42, paddingHorizontal: 14, alignSelf: 'flex-start' }, row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }, stack: { gap: 10, paddingVertical: 8 } });
