// Search: find a caller by name, handle or wallet, or a coin by symbol.
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AssetRow, CallerRow, useNow } from '@/components/calls';
import { Icon } from '@/components/Icon';
import { Empty, Screen, SectionHead, TopBar } from '@/components/ui';
import { crowd, leaderboard, spotOf, useFeed } from '@/lib/feed';
import { useMe } from '@/lib/me';
import { caller, handle } from '@/lib/nick';
import { colors, fonts, radius, space } from '@/theme';

export default function SearchScreen() {
  const [q, setQ] = useState('');
  const { calls, health, finals } = useFeed();
  const { address } = useMe();
  const now = useNow(30_000);
  const query = q.trim().toLowerCase();

  const coins = useMemo(() => {
    const byAsset = new Map(crowd(calls, now).map((c) => [c.asset, c]));
    const names = [...new Set([...byAsset.keys(), ...(health?.assets ?? []).map((a) => a.asset)])];
    return names
      .map((asset) => ({ asset, spot: spotOf(health, asset), dip: byAsset.get(asset)?.dip ?? 0, rise: byAsset.get(asset)?.rise ?? 0 }))
      .sort((a, b) => b.dip + b.rise - (a.dip + a.rise));
  }, [calls, health, now]);
  const rows = useMemo(() => leaderboard(calls, finals, now), [calls, finals, now]);
  const assetsBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of calls) {
      const xs = m.get(c.user) ?? [];
      if (!xs.includes(c.asset)) xs.push(c.asset);
      m.set(c.user, xs);
    }
    return m;
  }, [calls]);

  const coinHits = query ? coins.filter((c) => c.asset.toLowerCase().includes(query)) : coins.slice(0, 5);
  const callerHits = query
    ? rows.filter((r) => caller(r.address).name.toLowerCase().includes(query) || handle(r.address).includes(query.replace(/^@/, '')) || r.address.toLowerCase().startsWith(query))
    : rows.slice(0, 5);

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

      {coinHits.length ? (
        <>
          <SectionHead title={query ? 'Coins' : 'Trending coins'} />
          {coinHits.map((c) => (
            <AssetRow key={c.asset} asset={c.asset} spot={c.spot} dip={c.dip} rise={c.rise} onPress={() => router.navigate(`/feed?asset=${encodeURIComponent(c.asset)}` as Href)} />
          ))}
        </>
      ) : null}

      {callerHits.length ? (
        <>
          <SectionHead title={query ? 'Callers' : 'Top callers'} action={query ? undefined : 'Leaderboard'} onAction={() => router.navigate('/leaderboard' as Href)} />
          {callerHits.map((r) => (
            <CallerRow key={r.address} r={r} rank={rows.indexOf(r) + 1} me={address} assets={assetsBy.get(r.address) ?? []} />
          ))}
        </>
      ) : null}

      {query && !coinHits.length && !callerHits.length ? <Empty title={`Nothing matches “${q.trim()}”`} body="Try a coin like SOL, or a caller’s name." /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface2, borderRadius: radius.md, paddingHorizontal: space.md, height: 46 },
  input: { flex: 1, height: '100%', fontFamily: fonts.body, fontSize: 15, color: colors.text, outlineStyle: 'none' } as object,
});
