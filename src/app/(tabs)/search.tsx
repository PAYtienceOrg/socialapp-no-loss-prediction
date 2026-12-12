// Search: just a search box. Before you type, Sprout says what you can find; as you type, the coins
// (by symbol or name) and callers (by name, handle or wallet) that match.
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AssetRow, CallerRow, useNow } from '@/components/calls';
import { Icon } from '@/components/Icon';
import { Empty, Screen, SectionHead, TopBar } from '@/components/ui';
import { coinName } from '@/data/coins';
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

  const allCoins = useMemo(() => {
    const byAsset = new Map(crowd(calls, now).map((c) => [c.asset, c]));
    const names = [...new Set([...byAsset.keys(), ...(health?.assets ?? []).map((a) => a.asset)])];
    return names
      .map((asset) => ({ asset, spot: spotOf(health, asset), dip: byAsset.get(asset)?.dip ?? 0, rise: byAsset.get(asset)?.rise ?? 0 }))
      .sort((a, b) => b.dip + b.rise - (a.dip + a.rise));
  }, [calls, health, now]);
  const allCallers = useMemo(() => leaderboard(calls, finals, now), [calls, finals, now]);
  const assetsBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of calls) {
      const xs = m.get(c.user) ?? [];
      if (!xs.includes(c.asset)) xs.push(c.asset);
      m.set(c.user, xs);
    }
    return m;
  }, [calls]);

  const coins = query ? allCoins.filter((c) => c.asset.toLowerCase().includes(query) || coinName(c.asset).toLowerCase().includes(query)) : [];
  const callers = query
    ? allCallers.filter((r) => caller(r.address).name.toLowerCase().includes(query) || handle(r.address).includes(query.replace(/^@/, '')) || r.address.toLowerCase().startsWith(query))
    : [];

  return (
    <Screen tabs contentStyle={{ flexGrow: 1 }}>
      <TopBar title="Search" />
      <View style={styles.box}>
        <Icon name="search" size={18} color={colors.textDim} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Coins, callers or a wallet address"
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

      {!query ? (
        <Empty title="Find a coin or a caller" body="Try SOL, Tesla, or a name like Witty Duck." mood="happy" fill />
      ) : !coins.length && !callers.length ? (
        <Empty title={`Nothing matches “${q.trim()}”`} body="Try a coin like SOL, or a caller’s name." mood="thinking" fill />
      ) : (
        <>
          {coins.length ? (
            <>
              <SectionHead title={`Coins (${coins.length})`} />
              {coins.map((c) => (
                <AssetRow key={c.asset} asset={c.asset} spot={c.spot} dip={c.dip} rise={c.rise} onPress={() => router.push(`/coin/${encodeURIComponent(c.asset)}` as Href)} />
              ))}
            </>
          ) : null}
          {callers.length ? (
            <>
              <SectionHead title={`Callers (${callers.length})`} />
              {callers.map((r) => (
                <CallerRow key={r.address} r={r} rank={allCallers.indexOf(r) + 1} me={address} assets={assetsBy.get(r.address) ?? []} />
              ))}
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface2, borderRadius: radius.md, paddingHorizontal: space.md, height: 46 },
  input: { flex: 1, height: '100%', fontFamily: fonts.body, fontSize: 15, color: colors.text, outlineStyle: 'none' } as object,
});
