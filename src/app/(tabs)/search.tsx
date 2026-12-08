// Search: two tabs, Coins and Callers, each with one row of filters.
// - Coins: by group (All, Crypto, Stocks, Pre-IPO), most-called first. Matches symbol or name.
// - Callers: ranked by top paid, most calls or best hit rate. Matches name, handle or wallet.
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AssetRow, CallerRow, useNow } from '@/components/calls';
import { Icon } from '@/components/Icon';
import { Chip, Empty, Screen, Segmented, TopBar } from '@/components/ui';
import { COIN_GROUPS, coinName, inGroup, type CoinGroup } from '@/data/coins';
import { crowd, leaderboard, spotOf, useFeed, type CallerStats } from '@/lib/feed';
import { useMe } from '@/lib/me';
import { caller, handle } from '@/lib/nick';
import { colors, fonts, radius, space } from '@/theme';

type Tab = 'coins' | 'callers';
type Rank = 'paid' | 'calls' | 'hits';
const rate = (r: CallerStats) => (r.judged ? r.hits / r.judged : -1);
const RANKS: { key: Rank; label: string; note: string; by: (a: CallerStats, b: CallerStats) => number }[] = [
  { key: 'paid', label: '💰 Top paid', note: 'most paid upfront first', by: (a, b) => b.earned - a.earned },
  { key: 'calls', label: '📞 Most calls', note: 'most calls first', by: (a, b) => b.calls - a.calls || b.earned - a.earned },
  { key: 'hits', label: '🎯 Best hit rate', note: 'best hit rate first', by: (a, b) => rate(b) - rate(a) || b.judged - a.judged },
];

export default function SearchScreen() {
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('coins');
  const [group, setGroup] = useState<CoinGroup>('all');
  const [rank, setRank] = useState<Rank>('paid');
  const { calls, health, finals } = useFeed();
  const { address } = useMe();
  const now = useNow(30_000);
  const query = q.trim().toLowerCase();

  const allCoins = useMemo(() => {
    const byAsset = new Map(crowd(calls, now).map((c) => [c.asset, c]));
    const names = [...new Set([...byAsset.keys(), ...(health?.assets ?? []).map((a) => a.asset)])];
    return names
      .map((asset) => ({ asset, spot: spotOf(health, asset), dip: byAsset.get(asset)?.dip ?? 0, rise: byAsset.get(asset)?.rise ?? 0, desk: health?.assets?.find((a) => a.asset === asset) ?? null }))
      .sort((a, b) => b.dip + b.rise - (a.dip + a.rise));
  }, [calls, health, now]);
  const allCallers = useMemo(() => [...leaderboard(calls, finals, now)].sort(RANKS.find((r) => r.key === rank)!.by), [calls, finals, now, rank]);
  const assetsBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of calls) {
      const xs = m.get(c.user) ?? [];
      if (!xs.includes(c.asset)) xs.push(c.asset);
      m.set(c.user, xs);
    }
    return m;
  }, [calls]);

  const coins = allCoins.filter((c) => inGroup(group, c.asset, c.desk) && (!query || c.asset.toLowerCase().includes(query) || coinName(c.asset).toLowerCase().includes(query)));
  const callers = allCallers.filter(
    (r) => !query || caller(r.address).name.toLowerCase().includes(query) || handle(r.address).includes(query.replace(/^@/, '')) || r.address.toLowerCase().startsWith(query),
  );
  const count = (n: number) => (query ? ` (${n})` : '');
  const other = tab === 'coins' ? callers.length : coins.length;

  return (
    <Screen tabs>
      <TopBar title="Search" />
      <View style={styles.box}>
        <Icon name="search" size={18} color={colors.textDim} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={tab === 'coins' ? 'Search coins, like SOL or Tesla' : 'Search callers by name or wallet'}
          placeholderTextColor={colors.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={styles.input}
          accessibilityLabel="Search"
        />
        {q ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear" hitSlop={8} onPress={() => setQ('')}>
            <Icon name="close" size={16} color={colors.textDim} />
          </Pressable>
        ) : null}
      </View>

      <View style={{ marginTop: space.md }}>
        <Segmented<Tab>
          items={[
            { key: 'coins', label: `Coins${count(coins.length)}` },
            { key: 'callers', label: `Callers${count(callers.length)}` },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {tab === 'coins'
          ? COIN_GROUPS.map((g) => <Chip key={g.key} label={g.label} selected={group === g.key} onPress={() => setGroup(g.key)} />)
          : RANKS.map((r) => <Chip key={r.key} label={r.label} selected={rank === r.key} onPress={() => setRank(r.key)} />)}
      </ScrollView>
      <Text style={styles.note}>
        {tab === 'coins'
          ? `${coins.length} coin${coins.length === 1 ? '' : 's'} · most live calls first`
          : `${callers.length} caller${callers.length === 1 ? '' : 's'} · ${RANKS.find((r) => r.key === rank)!.note}`}
      </Text>

      {tab === 'coins'
        ? coins.map((c) => <AssetRow key={c.asset} asset={c.asset} spot={c.spot} dip={c.dip} rise={c.rise} onPress={() => router.push(`/coin/${encodeURIComponent(c.asset)}` as Href)} />)
        : callers.map((r, i) => <CallerRow key={r.address} r={r} rank={i + 1} me={address} assets={assetsBy.get(r.address) ?? []} />)}

      {(tab === 'coins' ? coins : callers).length === 0 ? (
        <Empty
          title={query ? `No ${tab} match “${q.trim()}”` : `No ${tab} here yet`}
          body={other ? `${other} ${tab === 'coins' ? 'caller' : 'coin'}${other === 1 ? '' : 's'} match. Switch tabs to see ${other === 1 ? 'it' : 'them'}.` : query ? 'Try a coin like SOL, or a caller’s name.' : 'Try another filter.'}
          action={other ? `Show ${tab === 'coins' ? 'callers' : 'coins'}` : undefined}
          onAction={() => setTab(tab === 'coins' ? 'callers' : 'coins')}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface2, borderRadius: radius.md, paddingHorizontal: space.md, height: 46 },
  input: { flex: 1, height: '100%', fontFamily: fonts.body, fontSize: 15, color: colors.text, outlineStyle: 'none' } as object,
  note: { fontFamily: fonts.body, fontSize: 12, color: colors.textFaint, marginTop: space.sm, marginBottom: space.xs },
});
