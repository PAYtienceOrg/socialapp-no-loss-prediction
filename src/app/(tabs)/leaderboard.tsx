// Leaderboard: callers ranked by what they were paid upfront, with FOMO-style time ranges and your rank.
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar, CallerRow, useNow } from '@/components/calls';
import { Button, Chip, Empty, Row, Screen, Segmented, T, TopBar } from '@/components/ui';
import { leaderboard, useFeed } from '@/lib/feed';
import { useFollowing } from '@/lib/follow';
import { money } from '@/lib/format';
import { useMe } from '@/lib/me';
import { colors, fonts, radius, space } from '@/theme';

type Range = 'all' | '30d' | '7d' | '24h';
type Scope = 'all' | 'following';
const DAY = 86_400_000;
const RANGE_MS: Record<Exclude<Range, 'all'>, number> = { '30d': 30 * DAY, '7d': 7 * DAY, '24h': DAY };
const RANGES: { key: Range; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: '30d', label: '30d' },
  { key: '7d', label: '7d' },
  { key: '24h', label: '24h' },
];

export default function LeaderboardScreen() {
  const [scope, setScope] = useState<Scope>('all');
  const [range, setRange] = useState<Range>('all');
  const { calls, finals } = useFeed();
  const { address } = useMe();
  const { list: following } = useFollowing();
  const now = useNow(30_000);

  const inRange = useMemo(() => (range === 'all' ? calls : calls.filter((c) => c.calledAt != null && c.calledAt >= now - RANGE_MS[range])), [calls, range, now]);
  const all = useMemo(() => leaderboard(inRange, finals, now), [inRange, finals, now]);
  const rows = scope === 'following' ? all.filter((r) => following.includes(r.address) || r.address === address) : all;
  const assetsBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of inRange) {
      const xs = m.get(c.user) ?? [];
      if (!xs.includes(c.asset)) xs.push(c.asset);
      m.set(c.user, xs);
    }
    return m;
  }, [inRange]);
  const myIdx = address ? all.findIndex((r) => r.address === address) : -1;

  return (
    <Screen tabs>
      <TopBar title="Leaderboard" />
      <Segmented<Scope>
        items={[
          { key: 'all', label: 'All callers' },
          { key: 'following', label: 'Following' },
        ]}
        value={scope}
        onChange={setScope}
      />
      <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
        <T v="smallBold" color={colors.textDim}>
          Paid upfront
        </T>
        <Row gap={6}>
          {RANGES.map((r) => (
            <Chip key={r.key} label={r.label} selected={range === r.key} onPress={() => setRange(r.key)} />
          ))}
        </Row>
      </Row>

      {myIdx >= 0 && address ? (
        <View style={[styles.you, { backgroundColor: colors.accentSoft }]}>
          <Avatar address={address} size={40} />
          <View style={{ flex: 1 }}>
            <T v="small">Your rank</T>
            <Text style={styles.rank}>#{myIdx + 1}</Text>
          </View>
          <Text style={styles.paid}>+{money(all[myIdx].earned)}</Text>
        </View>
      ) : (
        <View style={styles.you}>
          <View style={{ flex: 1 }}>
            <T v="bodyBold">You’re not on the board yet</T>
            <T v="small">Copy any call and you’re ranked by what you’re paid upfront.</T>
          </View>
          <Button small kind="sun" title="Browse calls" onPress={() => router.navigate('/feed' as Href)} />
        </View>
      )}

      <View style={{ marginTop: space.md }}>
        {rows.map((r) => (
          <CallerRow key={r.address} r={r} rank={all.indexOf(r) + 1} me={address} assets={assetsBy.get(r.address) ?? []} />
        ))}
      </View>
      {!rows.length ? (
        scope === 'following' ? (
          <Empty title="No one you follow has called yet" body="Follow callers from their profile to compare them here." mood="happy" />
        ) : (
          <Empty title={range === 'all' ? 'No callers yet' : `No calls in the last ${range === '24h' ? 'day' : range.replace('d', ' days')}`} body="Try a longer range." mood="sleepy" prop="zzz" />
        )
      ) : null}
      <T v="tiny" center style={{ marginTop: space.lg }}>
        Ranked by what callers were paid upfront. Hits use PAYtience’s posted price, or the market price at the end until one is posted.
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  you: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: space.md },
  rank: { fontFamily: fonts.bodyBold, fontSize: 22, color: colors.text },
  paid: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.reward },
});
