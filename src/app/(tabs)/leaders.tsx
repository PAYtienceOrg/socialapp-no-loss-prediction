import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar, CallerName, useNow } from '@/components/calls';
import { Card, Row, Screen, SproutSays, T } from '@/components/ui';
import { leaderboard, useFeed } from '@/lib/feed';
import { money, usd } from '@/lib/format';
import { useMe } from '@/lib/me';
import { colors, fonts, space } from '@/theme';

const MEDALS = ['🥇', '🥈', '🥉'];

export default function LeadersScreen() {
  const { calls, finals } = useFeed();
  const { address } = useMe();
  const now = useNow(30_000);
  const rows = useMemo(() => leaderboard(calls, finals, now), [calls, finals, now]);

  return (
    <Screen tabs>
      <Text style={styles.title}>Top callers</Text>
      <SproutSays mood="wink" pose="point" size={76}>
        Ranked by what they got paid upfront. Tap anyone to see their calls, then copy the ones you like.
      </SproutSays>
      <View style={{ gap: space.md, marginTop: space.lg }}>
        {rows.map((r, i) => (
          <Card key={r.address} onPress={() => router.push(`/caller/${r.address}`)} style={{ padding: space.md }} color={r.address === address ? colors.blueSoft : colors.paper}>
            <Row gap={space.md}>
              <Text style={styles.rank}>{MEDALS[i] ?? `#${i + 1}`}</Text>
              <Avatar address={r.address} size={42} />
              <View style={{ flex: 1 }}>
                <CallerName address={r.address} you={r.address === address} />
                <T v="tiny">
                  {r.calls} call{r.calls === 1 ? '' : 's'} · {r.live} live · {usd(r.staked)} called
                  {r.judged ? ` · hit ${r.hits}/${r.judged}` : ''}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.earned}>{money(r.earned)}</Text>
                <T v="tiny">paid upfront</T>
              </View>
            </Row>
          </Card>
        ))}
        {!rows.length ? (
          <Card>
            <T v="body">No callers yet. Be the first.</T>
          </Card>
        ) : null}
      </View>
      <T v="tiny" center style={{ marginTop: space.lg }}>
        Hit counts use PAYtience’s posted price, or the market price at the end until one is posted.
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 30, color: colors.navy, marginTop: space.md, marginBottom: space.md },
  rank: { fontFamily: fonts.display, fontSize: 22, minWidth: 34, textAlign: 'center', color: colors.navy },
  earned: { fontFamily: fonts.display, fontSize: 18, color: colors.reward },
});
