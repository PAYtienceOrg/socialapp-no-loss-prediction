// A coin's page, laid out like a FOMO coin page: price and chart on top, then Holders (who has a live
// call on it), Feed (every call on it) and About, with Dip and Rise order buttons pinned to the bottom.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AssetLogo, Avatar, CallRow, useNow } from '@/components/calls';
import { bigUsd, CoinGeckoCredit } from '@/components/odds';
import { PriceChart, type TargetLine } from '@/components/PriceChart';
import { DevnetBadge, Empty, IconButton, Screen, Segmented, T, tap } from '@/components/ui';
import { coinAbout, coinKind, coinName } from '@/data/coins';
import { finalKey, spotOf, useFeed, type Call } from '@/lib/feed';
import { money, pct, usd, when } from '@/lib/format';
import { hasChart, useHistory, useMarket, type Point } from '@/lib/history';
import type { DeskAsset } from '@/live/api';
import { useMe } from '@/lib/me';
import { caller, handle } from '@/lib/nick';
import { colors, fonts, MAX_WIDTH, radius, space } from '@/theme';

const RANGES = [
  { key: '1D', days: 1, label: 'past day' },
  { key: '1W', days: 7, label: 'past week' },
  { key: '1M', days: 30, label: 'past month' },
  { key: '3M', days: 90, label: 'past 3 months' },
  { key: '1Y', days: 365, label: 'past year' },
] as const;
type RangeKey = (typeof RANGES)[number]['key'];
type Tab = 'holders' | 'feed' | 'about';

type Holder = { address: string; calls: number; locked: number; reward: number; dip: number; rise: number };

export default function CoinScreen() {
  const { asset: raw } = useLocalSearchParams<{ asset: string }>();
  const asset = String(raw ?? '');
  const { status, health, calls, finals } = useFeed();
  const { address: me } = useMe();
  const now = useNow(15_000);
  const [range, setRange] = useState<RangeKey>('1W');
  const [tab, setTab] = useState<Tab>('holders');
  const [scrub, setScrub] = useState<Point | null>(null);

  const r = RANGES.find((x) => x.key === range) ?? RANGES[1];
  const hist = useHistory(asset, r.days);
  const desk = health?.assets?.find((a) => a.asset === asset) ?? null;
  const spot = spotOf(health, asset);

  const mine = useMemo(() => calls.filter((c) => c.asset === asset), [calls, asset]);
  const live = useMemo(() => mine.filter((c) => c.endsAt > now), [mine, now]);

  // A chart only when its market price matches the price PAYtience trades at (PAXG, for one, is
  // priced from the GLD fund here, not from gold itself).
  const points = hist.status === 'ok' ? hist.points : null;
  const chartOk = !!points && (spot == null || Math.abs(points[points.length - 1].p / spot - 1) < 0.25);

  const first = chartOk ? points![0].p : null;
  const shown = scrub?.p ?? spot ?? (chartOk ? points![points!.length - 1].p : null);
  const change = first != null && shown != null ? (shown - first) / first : null;
  const up = (change ?? 0) >= 0;
  const lineColor = change == null ? colors.accent : up ? colors.rise : colors.dip;

  // The crowd's nearest live targets on each side, drawn on the chart.
  const targets = useMemo<TargetLine[]>(() => {
    if (!chartOk || spot == null) return [];
    const near = (c: Call) => Math.abs(c.target / spot - 1) < 0.35;
    // only targets still ahead of the price: a dip below it, a rise above it
    const dips = live.filter((c) => c.dir === 'dip' && c.target < spot && near(c)).sort((a, b) => b.target - a.target);
    const rises = live.filter((c) => c.dir === 'rise' && c.target > spot && near(c)).sort((a, b) => a.target - b.target);
    const out: TargetLine[] = [];
    if (dips[0]) out.push({ price: dips[0].target, color: colors.dip, label: '⬇ Dip call' });
    if (rises[0]) out.push({ price: rises[0].target, color: colors.rise, label: '⬆ Rise call' });
    return out;
  }, [chartOk, spot, live]);

  const holders = useMemo(() => {
    const by = new Map<string, Holder>();
    for (const c of live) {
      const h = by.get(c.user) ?? { address: c.user, calls: 0, locked: 0, reward: 0, dip: 0, rise: 0 };
      h.calls += 1;
      h.locked += c.stakeUsd;
      h.reward += c.reward;
      h[c.dir] += 1;
      by.set(c.user, h);
    }
    return [...by.values()].sort((a, b) => b.locked - a.locked);
  }, [live]);
  const lockedTotal = holders.reduce((s, h) => s + h.locked, 0);

  const latest = useMemo(() => [...mine].sort((a, b) => (b.calledAt ?? 0) - (a.calledAt ?? 0) || b.endsAt - a.endsAt), [mine]);

  const stats = useMemo(() => {
    let paid = 0;
    let hits = 0;
    let judged = 0;
    for (const c of mine) {
      paid += c.reward;
      if (c.endsAt <= now) {
        const f = finals[finalKey(c)];
        if (f) {
          judged += 1;
          if (c.dir === 'dip' ? f.price <= c.target : f.price >= c.target) hits += 1;
        }
      }
    }
    return { paid, hits, judged, callers: new Set(mine.map((c) => c.user)).size };
  }, [mine, finals, now]);

  // Above the order buttons: a shortcut to copy the best-paying live call that isn't yours.
  const bestCopy = live.filter((c) => c.user !== me).sort((a, b) => b.rewardPct - a.rewardPct)[0] ?? null;
  const tradable = desk?.tradable !== false;

  const loadingFeed = status === 'loading' && !calls.length;

  return (
    <Screen
      header={
        <View style={styles.header}>
          <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <View style={styles.headerMid}>
            <AssetLogo asset={asset} size={28} />
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.headerName} numberOfLines={1}>
                {coinName(asset)}
              </Text>
              <Text style={styles.headerSym}>{asset}</Text>
            </View>
          </View>
          <DevnetBadge />
        </View>
      }
      footer={
        <View style={{ gap: space.sm }}>
          {bestCopy ? <CopyLink c={bestCopy} /> : null}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <OrderButton asset={asset} dir="dip" tradable={tradable} />
            <OrderButton asset={asset} dir="rise" tradable={tradable} />
          </View>
        </View>
      }>
      {/* price */}
      <Text style={styles.price}>{shown != null ? usd(shown) : '–'}</Text>
      <Text style={styles.change}>
        {change != null ? (
          <Text style={{ color: up ? colors.rise : colors.dip }}>
            {up ? '▲' : '▼'} {pct(Math.abs(change) * 100)} ({usd(Math.abs((shown ?? 0) - (first ?? 0)))}){' '}
          </Text>
        ) : null}
        <Text style={{ color: colors.textFaint }}>{scrub ? when(scrub.t) : change != null ? r.label : coinKind(asset, desk) === 'private' ? 'priced by a model' : ' '}</Text>
      </Text>

      {/* chart */}
      <View style={{ marginTop: space.md }}>
        {!hasChart(asset) ? (
          <ChartNote emoji="🔒" text="Private company: no market to chart. PAYtience prices it from a model." />
        ) : hist.status === 'loading' ? (
          <View style={styles.chartBox}>
            <ActivityIndicator color={colors.textDim} />
          </View>
        ) : hist.status === 'error' ? (
          <ChartNote emoji="⏳" text="The free price feed is busy. Pick a range again in a minute." />
        ) : !chartOk ? (
          <ChartNote emoji="📉" text="No market chart for this one yet." />
        ) : (
          <PriceChart points={points!} color={lineColor} targets={targets} onScrub={setScrub} />
        )}
      </View>
      {hasChart(asset) ? <CoinGeckoCredit style={{ textAlign: 'right', marginTop: space.xs }} /> : null}
      {hasChart(asset) && (hist.status !== 'ok' || chartOk) && hist.status !== 'none' ? (
        <View style={styles.ranges}>
          {RANGES.map((x) => (
            <Pressable
              key={x.key}
              accessibilityRole="button"
              accessibilityState={{ selected: x.key === range }}
              onPress={() => {
                tap();
                setRange(x.key);
              }}
              style={[styles.range, x.key === range && { backgroundColor: colors.surface2 }]}>
              <Text style={[styles.rangeText, x.key === range && { color: colors.text }]}>{x.key}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* quick stats */}
      <View style={styles.stats}>
        <Stat label="Live calls" value={String(live.length)} sub={live.length ? `⬇${live.filter((c) => c.dir === 'dip').length}  ⬆${live.filter((c) => c.dir === 'rise').length}` : undefined} />
        <Stat label="Locked" value={money(lockedTotal).replace(/\.\d+$/, '')} />
        <Stat label="Paid upfront" value={money(stats.paid)} color={colors.reward} />
      </View>

      <Segmented<Tab>
        items={[
          { key: 'holders', label: holders.length ? `Holders (${holders.length})` : 'Holders' },
          { key: 'feed', label: mine.length ? `Feed (${mine.length})` : 'Feed' },
          { key: 'about', label: 'About' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {loadingFeed && tab !== 'about' ? (
        <View style={{ alignItems: 'center', paddingVertical: space.xl, gap: space.sm }}>
          <ActivityIndicator color={colors.text} />
          <T v="small">Reading calls from Solana and Base…</T>
        </View>
      ) : tab === 'holders' ? (
        holders.length ? (
          <View>
            <Text style={styles.note}>People with a live call on {asset}, by how much they have locked.</Text>
            {holders.map((h, i) => (
              <HolderRow key={h.address} h={h} rank={i + 1} share={lockedTotal ? h.locked / lockedTotal : 0} you={h.address === me} />
            ))}
          </View>
        ) : (
          <Empty title={`No one has a live ${asset} call`} body="When someone calls it, they show up here." mood="thinking" />
        )
      ) : tab === 'feed' ? (
        latest.length ? (
          latest.slice(0, 60).map((c) => <CallRow key={c.address} c={c} health={health} finals={finals} now={now} me={me} />)
        ) : (
          <Empty title={`No ${asset} calls yet`} body="Calls on this coin show up here, newest first." mood="thinking" />
        )
      ) : (
        <About asset={asset} spot={spot} desk={desk} stats={stats} total={mine.length} />
      )}
    </Screen>
  );
}

/** Today's market numbers from CoinGecko, for coins that trade somewhere. */
function MarketCard({ asset }: { asset: string }) {
  const m = useMarket(asset);
  if (!hasChart(asset) || !m) return null;
  const sign = (n: number) => `${n >= 0 ? '+' : '−'}${pct(Math.abs(n))}`;
  const rows: [string, string][] = [];
  if (m.change24h != null) rows.push(['24h change', sign(m.change24h)]);
  if (m.change7d != null) rows.push(['7d change', sign(m.change7d)]);
  if (m.low24h != null && m.high24h != null) rows.push(['24h range', `${usd(m.low24h)} – ${usd(m.high24h)}`]);
  if (m.volume24h != null) rows.push(['24h volume', bigUsd(m.volume24h)]);
  if (m.marketCap != null) rows.push(['Market cap', bigUsd(m.marketCap)]);
  if (m.ath != null && m.athChange != null) rows.push(['All-time high', `${usd(m.ath)} (${sign(m.athChange)} since)`]);
  if (!rows.length) return null;
  return (
    <View style={styles.infoCard}>
      <Text style={styles.howTitle}>{asset} market today</Text>
      {rows.map(([k, v], i) => (
        <Info key={k} label={k} value={v} last={i === rows.length - 1} />
      ))}
      <CoinGeckoCredit style={{ marginTop: space.sm }} />
    </View>
  );
}

function ChartNote({ emoji, text }: { emoji: string; text: string }) {
  return (
    <View style={[styles.chartBox, { gap: space.sm, paddingHorizontal: space.xl }]}>
      <Text style={{ fontSize: 28 }}>{emoji}</Text>
      <T v="small" center>
        {text}
      </T>
    </View>
  );
}

function Stat({ label, value, sub, color = colors.text }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]} numberOfLines={1}>
        {value}
      </Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </View>
  );
}

function HolderRow({ h, rank, share, you }: { h: Holder; rank: number; share: number; you: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${caller(h.address).name}, ${money(h.locked)} locked`}
      onPress={() => {
        tap();
        router.push(`/caller/${h.address}`);
      }}
      style={({ pressed }) => [styles.holder, you && { backgroundColor: colors.accentSoft }, pressed && { backgroundColor: colors.surface2 }]}>
      <Text style={styles.rank}>{rank}</Text>
      <Avatar address={h.address} size={38} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {caller(h.address).name}
          {you ? <Text style={styles.you}>{'  '}you</Text> : null}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {handle(h.address)} · {h.dip ? <Text style={{ color: colors.dip }}>⬇{h.dip} </Text> : null}
          {h.rise ? <Text style={{ color: colors.rise }}>⬆{h.rise} </Text> : null}· <Text style={{ color: colors.reward }}>+{money(h.reward)}</Text>
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4, minWidth: 74 }}>
        <Text style={styles.amt}>{money(h.locked)}</Text>
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${Math.max(4, share * 100)}%` }]} />
        </View>
        <Text style={styles.tiny}>{pct(share * 100)} of locked</Text>
      </View>
    </Pressable>
  );
}

function About({
  asset,
  spot,
  desk,
  stats,
  total,
}: {
  asset: string;
  spot: number | null;
  desk: DeskAsset | null;
  stats: { paid: number; hits: number; judged: number; callers: number };
  total: number;
}) {
  const tod = desk?.expiry_time_of_day;
  const ends = tod != null ? `${String(Math.floor(tod / 3600)).padStart(2, '0')}:${String(Math.floor((tod % 3600) / 60)).padStart(2, '0')} UTC` : null;
  const name = coinName(asset);
  return (
    <View style={{ gap: space.md }}>
      <T v="body" style={{ color: colors.textDim, lineHeight: 22 }}>
        {coinAbout(asset, desk)}
      </T>
      <View style={styles.infoCard}>
        <Info label="Price now" value={spot != null ? usd(spot) : '–'} />
        {ends ? <Info label="Calls end at" value={ends} /> : null}
        <Info label="Callers" value={String(stats.callers)} />
        <Info label="Calls, all time" value={String(total)} />
        <Info label="Called it" value={stats.judged ? `${stats.hits} of ${stats.judged} ended calls` : 'None ended yet'} />
        <Info label="Paid upfront, all time" value={money(stats.paid)} valueColor={colors.reward} last />
      </View>
      <MarketCard asset={asset} />
      <View style={styles.infoCard}>
        <Text style={styles.howTitle}>How {asset} calls work</Text>
        <Text style={styles.how}>
          <Text style={{ color: colors.dip }}>⬇ Dip call. </Text>
          You lock USDC and pick a lower price. If {name} dips to it by the end date, you buy {asset} at that price. If not, you get your USDC back.
        </Text>
        <Text style={styles.how}>
          <Text style={{ color: colors.rise }}>⬆ Rise call. </Text>
          You lock {asset} and pick a higher price. If {name} rises to it, you sell at that price. If not, you get your {asset} back.
        </Text>
        <Text style={styles.how}>
          <Text style={{ color: colors.reward }}>💰 Either way </Text>
          you keep the reward. It’s paid to you upfront, the moment you make the call.
        </Text>
      </View>
    </View>
  );
}

function Info({ label, value, valueColor = colors.text, last }: { label: string; value: string; valueColor?: string; last?: boolean }) {
  return (
    <View style={[styles.info, !last && { borderBottomWidth: 1, borderBottomColor: colors.line }]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, { color: valueColor }]}>{value}</Text>
    </View>
  );
}

/** FOMO's Buy / Sell: make your own call on this coin. */
function OrderButton({ asset, dir, tradable }: { asset: string; dir: 'dip' | 'rise'; tradable: boolean }) {
  const color = dir === 'dip' ? colors.dip : colors.rise;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !tradable }}
      disabled={!tradable}
      onPress={() => {
        tap('medium');
        router.push(`/trade/${encodeURIComponent(asset)}?dir=${dir}` as Href);
      }}
      style={({ pressed }) => [styles.copyBtn, { backgroundColor: tradable ? color : colors.surface3 }, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}>
      <Text style={[styles.copyTitle, { color: tradable ? colors.onLight : colors.textFaint }]}>{dir === 'dip' ? '⬇ Dip' : '⬆ Rise'}</Text>
      <Text style={[styles.copySub, { color: tradable ? colors.onLight : colors.textFaint }]} numberOfLines={1}>
        {!tradable ? 'Preview only' : dir === 'dip' ? 'Get paid to buy lower' : 'Get paid to sell higher'}
      </Text>
    </Pressable>
  );
}

/** "Or copy the top call: ⬇ $57.00 · 4.7% upfront   Copy" */
function CopyLink({ c }: { c: Call }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Copy ${caller(c.user).name}'s call`}
      onPress={() => {
        tap();
        router.push(`/copy/${c.address}`);
      }}
      style={({ pressed }) => [styles.copyLink, pressed && { backgroundColor: colors.surface2 }]}>
      <Avatar address={c.user} size={22} />
      <Text style={styles.copyLinkText} numberOfLines={1}>
        Or copy the top call:{' '}
        <Text style={{ color: c.dir === 'dip' ? colors.dip : colors.rise }}>
          {c.dir === 'dip' ? '⬇' : '⬆'} {usd(c.target)}
        </Text>{' '}
        · <Text style={{ color: colors.reward }}>{pct(c.rewardPct)} upfront</Text>
      </Text>
      <Text style={styles.copyLinkGo}>Copy ›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  headerMid: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  headerName: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  headerSym: { fontFamily: fonts.body, fontSize: 12, color: colors.textDim },
  price: { fontFamily: fonts.bodyBold, fontSize: 38, color: colors.text, letterSpacing: -0.5, fontVariant: ['tabular-nums'], marginTop: space.sm },
  change: { fontFamily: fonts.bodyBold, fontSize: 14, marginTop: 2, fontVariant: ['tabular-nums'] },
  chartBox: { height: 210, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderRadius: radius.md },
  ranges: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.md },
  range: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.sm },
  rangeText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textFaint },
  stats: { flexDirection: 'row', gap: space.sm, marginTop: space.lg, marginBottom: space.md },
  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: space.md, paddingVertical: 10 },
  statLabel: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint },
  statValue: { fontFamily: fonts.bodyBold, fontSize: 17, marginTop: 2, fontVariant: ['tabular-nums'] },
  statSub: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.textDim, marginTop: 1 },
  note: { fontFamily: fonts.body, fontSize: 12, color: colors.textFaint, marginBottom: space.sm },
  holder: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, paddingHorizontal: space.sm, borderRadius: radius.md },
  rank: { width: 20, textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textDim },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  you: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.accent },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.textDim, marginTop: 1 },
  amt: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text, fontVariant: ['tabular-nums'] },
  tiny: { fontFamily: fonts.body, fontSize: 10, color: colors.textFaint },
  bar: { width: 64, height: 4, borderRadius: 2, backgroundColor: colors.surface3, overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2, backgroundColor: colors.accent },
  infoCard: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: space.md, paddingVertical: space.xs },
  info: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11, gap: space.md },
  infoLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.textDim },
  infoValue: { fontFamily: fonts.bodyBold, fontSize: 14, fontVariant: ['tabular-nums'], flexShrink: 1, textAlign: 'right' },
  howTitle: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text, paddingTop: space.sm },
  how: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.textDim, paddingVertical: 6 },
  copyBtn: { flex: 1, borderRadius: radius.lg, paddingVertical: 10, paddingHorizontal: space.md, alignItems: 'center' },
  copyTitle: { fontFamily: fonts.bodyBold, fontSize: 16 },
  copyLink: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: space.md, paddingVertical: 8 },
  copyLinkText: { flex: 1, fontFamily: fonts.body, fontSize: 12, color: colors.textDim },
  copyLinkGo: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  copySub: { fontFamily: fonts.body, fontSize: 11, marginTop: 1, opacity: 0.8 },
});
