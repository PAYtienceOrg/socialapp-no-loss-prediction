// Search: find a caller by name, handle or wallet, or a coin by symbol. With an empty box: trending coins
// and top callers, filtered by kind (All / Coins / Callers), coin group, or how callers are ranked.
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AssetRow, CallerRow, useNow } from '@/components/calls';
import { Icon } from '@/components/Icon';
import { Chip, Empty, Screen, SectionHead, Segmented, TopBar } from '@/components/ui';
import { COIN_GROUPS, inGroup, type CoinGroup } from '@/data/coins';
import { crowd, leaderboard, spotOf, useFeed, type CallerStats } from '@/lib/feed';
import { useMe } from '@/lib/me';
import { caller, handle } from '@/lib/nick';
import { colors, fonts, radius, space } from '@/theme';

type Kind = 'all' | 'coins' | 'callers';
type Rank = 'paid' | 'calls' | 'hits';
const RANKS: { key: Rank; label: string; by: (a: CallerStats, b: CallerStats) => number }[] = [
  { key: 'paid', label: '💰 Top paid', by: (a, b) => b.earned - a.earned },
  { key: 'calls', label: '📞 Most calls', by: (a, b) => b.calls - a.calls || b.earned - a.earned },
  { key: 'hits', label: '🎯 Best hit rate', by: (a, b) => rate(b) - rate(a) || b.judged - a.judged },
];
const rate = (r: CallerStats) => (r.judged ? r.hits / r.judged : -1);

export default function SearchScreen() {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const [group, setGroup] = useState<CoinGroup>('all');
  const [rank, setRank] = useState<Rank>('paid');
  const { calls, health, finals } = useFeed();
  const { address } = useMe();
  const now = useNow(30_000);
  const query = q.trim().toLowerCase();

  const coins = useMemo(() => {
    const byAsset = new Map(crowd(calls, now).map((c) => [c.asset, c]));
    const names = [...new Set([...byAsset.keys(), ...(health?.assets ?? []).map((a) => a.asset)])];
    return names
      .filter((asset) => inGroup(group, asset, health?.assets?.find((a) => a.asset === asset)))
      .map((asset) => ({ asset, spot: spotOf(health, asset), dip: byAsset.get(asset)?.dip ?? 0, rise: byAsset.get(asset)?.rise ?? 0 }))
      .sort((a, b) => b.dip + b.rise - (a.dip + a.rise));
  }, [calls, health, now, group]);
  const rows = useMemo(() => [...leaderboard(calls, finals, now)].sort(RANKS.find((r) => r.key === rank)!.by), [calls, finals, now, rank]);
  const assetsBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of calls) {
      const xs = m.get(c.user) ?? [];
      if (!xs.includes(c.asset)) xs.push(c.asset);
      m.set(c.user, xs);
    }
    return m;
  }, [calls]);

  const n = kind === 'all' ? 5 : 50;
  const coinHits = kind === 'callers' ? [] : query ? coins.filter((c) => c.asset.toLowerCase().includes(query)) : coins.slice(0, n);
  const callerHits = kind === 'coins' ? [] : query
    ? rows.filter((r) => caller(r.address).name.toLowerCase().includes(query) || handle(r.address).includes(query.replace(/^@/, '')) || r.address.toLowerCase().startsWith(query))
    : rows.slice(0, n);

  return (
    <Screen tabs>
      <TopBar title="Search" />
      <View style={styles.box}>
        <Icon name="search" size={18} color={colors.textDim} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Callers, coins or a wallet address"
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
        <Segmented<Kind>
          items={[
            { key: 'all', label: 'All' },
            { key: 'coins', label: 'Coins' },
            { key: 'callers', label: 'Callers' },
          ]}
          value={kind}
          onChange={setKind}
        />
      </View>
      {kind !== 'callers' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingBottom: space.xs }}>
          {COIN_GROUPS.map((g) => (
            <Chip key={g.key} label={g.label} selected={group === g.key} onPress={() => setGroup(g.key)} />
          ))}
        </ScrollView>
      ) : null}

      {coinHits.length ? (
        <>
          <SectionHead title={query ? 'Coins' : 'Trending coins'} action={kind === 'all' && !query ? 'See all' : undefined} onAction={() => setKind('coins')} />
          {coinHits.map((c) => (
            <AssetRow key={c.asset} asset={c.asset} spot={c.spot} dip={c.dip} rise={c.rise} onPress={() => router.push(`/coin/${encodeURIComponent(c.asset)}` as Href)} />
          ))}
        </>
      ) : null}

      {callerHits.length ? (
        <>
          <SectionHead title={query ? 'Callers' : 'Top callers'} action={query ? undefined : kind === 'all' ? 'See all' : 'Leaderboard'} onAction={() => (kind === 'all' ? setKind('callers') : router.navigate('/leaderboard' as Href))} />
          {kind === 'callers' ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingBottom: space.sm }}>
              {RANKS.map((r) => (
                <Chip key={r.key} label={r.label} selected={rank === r.key} onPress={() => setRank(r.key)} />
              ))}
            </ScrollView>
          ) : null}
          {callerHits.map((r) => (
            <CallerRow key={r.address} r={r} rank={rows.indexOf(r) + 1} me={address} assets={assetsBy.get(r.address) ?? []} />
          ))}
        </>
      ) : null}

      {!coinHits.length && !callerHits.length ? (
        query ? <Empty title={`Nothing matches “${q.trim()}”`} body="Try a coin like SOL, or a caller’s name." /> : <Empty title="Nothing here yet" body="Try another filter." />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface2, borderRadius: radius.md, paddingHorizontal: space.md, height: 46 },
  input: { flex: 1, height: '100%', fontFamily: fonts.body, fontSize: 15, color: colors.text, outlineStyle: 'none' } as object,
});
