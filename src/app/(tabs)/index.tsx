import { useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SkyBackground } from '@/components/Art';
import { CallCard, CrowdStrip, useNow } from '@/components/calls';
import { Sprout } from '@/components/Sprout';
import { Button, Chip, Row, T } from '@/components/ui';
import { crowd, refreshFeed, statusOf, useFeed } from '@/lib/feed';
import { money } from '@/lib/format';
import { useMe } from '@/lib/me';
import { colors, fonts, MAX_WIDTH, radius, space, sticker } from '@/theme';

type Filter = 'live' | 'new' | 'hit';

export default function FeedScreen() {
  const insets = useSafeAreaInsets();
  const { status, error, health, calls, finals } = useFeed();
  const { address } = useMe();
  const now = useNow(15_000);
  const [filter, setFilter] = useState<Filter>('live');
  const [asset, setAsset] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const strip = useMemo(() => crowd(calls, now), [calls, now]);
  const totals = useMemo(
    () => ({ paid: calls.reduce((s, c) => s + c.reward, 0), callers: new Set(calls.map((c) => c.user)).size, live: calls.filter((c) => c.endsAt > now).length }),
    [calls, now],
  );
  const list = useMemo(() => {
    let xs = asset ? calls.filter((c) => c.asset === asset) : calls;
    if (filter === 'live') xs = xs.filter((c) => c.endsAt > now).sort((a, b) => a.endsAt - b.endsAt);
    else if (filter === 'new') xs = [...xs].sort((a, b) => (b.calledAt ?? 0) - (a.calledAt ?? 0) || b.endsAt - a.endsAt);
    else xs = xs.filter((c) => statusOf(c, health, finals, now).kind === 'hit').sort((a, b) => b.endsAt - a.endsAt);
    return xs;
  }, [calls, filter, asset, health, finals, now]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.skyBottom }}>
      <SkyBackground />
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + space.md, paddingBottom: 130 + insets.bottom, paddingHorizontal: space.lg, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await refreshFeed();
              setRefreshing(false);
            }}
          />
        }>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={styles.logo}>Called It</Text>
          <View style={styles.devnet}>
            <Text style={styles.devnetText}>Solana devnet · test money</Text>
          </View>
        </Row>

        <View style={[styles.hero, sticker(4)]}>
          <View style={{ flex: 1, gap: 6 }}>
            <T v="h2">Get paid to call it.</T>
            <T v="small" color={colors.ink}>
              Call where a price goes. A market maker pays you the moment you call. No liquidations, ever.
            </T>
          </View>
          <Sprout size={96} pose="cheer" mood="excited" prop="sign" signText="Called it!" />
        </View>

        <Row gap={space.sm} style={{ marginTop: space.md }}>
          <Stat big={money(totals.paid)} small="paid upfront" />
          <Stat big={String(totals.live)} small="live calls" />
          <Stat big={String(totals.callers)} small="callers" />
        </Row>

        <T v="label" style={{ marginTop: space.xl, marginBottom: 4 }}>
          What the crowd is calling
        </T>
        <CrowdStrip crowd={strip} selected={asset} onSelect={setAsset} />

        <Row gap={space.sm} style={{ marginTop: space.lg, marginBottom: space.md, flexWrap: 'wrap' }}>
          <Chip label="⏳ Live" selected={filter === 'live'} onPress={() => setFilter('live')} />
          <Chip label="✨ Just called" selected={filter === 'new'} onPress={() => setFilter('new')} />
          <Chip label="🎯 Called it" selected={filter === 'hit'} onPress={() => setFilter('hit')} />
        </Row>

        {status === 'loading' ? (
          <View style={styles.empty}>
            <ActivityIndicator color={colors.navy} />
            <T v="small">Reading calls from Solana…</T>
          </View>
        ) : status === 'error' ? (
          <View style={styles.empty}>
            <Sprout size={110} mood="worried" prop="sweat" />
            <T v="bodyBold" center>
              {error ?? 'Can’t reach Solana right now.'}
            </T>
            <Button small title="Try again" onPress={() => void refreshFeed()} />
          </View>
        ) : list.length === 0 ? (
          <View style={styles.empty}>
            <Sprout size={110} mood="sleepy" prop="zzz" />
            <T v="bodyBold" center>
              {filter === 'hit' ? 'No hits judged yet.' : 'Nothing here yet.'}
            </T>
            <T v="small" center>
              {filter === 'hit' ? 'Ended calls show up here once the price at the end is in.' : 'Pull to refresh, or try another filter.'}
            </T>
          </View>
        ) : (
          list.map((c) => <CallCard key={c.address} c={c} health={health} finals={finals} now={now} me={address} />)
        )}
      </ScrollView>
    </View>
  );
}

function Stat({ big, small }: { big: string; small: string }) {
  return (
    <View style={[styles.stat, sticker(3)]}>
      <Text style={styles.statBig} numberOfLines={1}>
        {big}
      </Text>
      <Text style={styles.statSmall}>{small}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { fontFamily: fonts.display, fontSize: 30, color: colors.navy, letterSpacing: -0.5 },
  devnet: { backgroundColor: colors.practice, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.navy, paddingHorizontal: 10, paddingVertical: 4 },
  devnetText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.navy },
  hero: { marginTop: space.md, backgroundColor: colors.paper, borderRadius: radius.lg, padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stat: { flex: 1, backgroundColor: colors.cream, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center' },
  statBig: { fontFamily: fonts.display, fontSize: 20, color: colors.navy },
  statSmall: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.muted },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl },
});
