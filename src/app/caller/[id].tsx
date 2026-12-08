import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar, CallCard, CallerName, useNow } from '@/components/calls';
import { Card, Header, Row, Screen, T } from '@/components/ui';
import { leaderboard, useFeed } from '@/lib/feed';
import { money } from '@/lib/format';
import { useMe } from '@/lib/me';
import { colors, fonts, space } from '@/theme';

export default function CallerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { calls, health, finals } = useFeed();
  const { address } = useMe();
  const now = useNow(15_000);
  const theirs = useMemo(() => calls.filter((c) => c.user === id).sort((a, b) => (b.calledAt ?? 0) - (a.calledAt ?? 0) || b.endsAt - a.endsAt), [calls, id]);
  const stats = useMemo(() => leaderboard(theirs, finals, now)[0], [theirs, finals, now]);

  return (
    <Screen header={<Header title="Caller" />}>
      <View style={{ alignItems: 'center', gap: space.sm, marginTop: space.md }}>
        <Avatar address={id} size={84} />
        <CallerName address={id} you={id === address} v="h1" />
      </View>
      {stats ? (
        <Row gap={space.sm} style={{ marginTop: space.lg, marginBottom: space.lg }}>
          <Box big={money(stats.earned)} small="paid upfront" />
          <Box big={String(stats.calls)} small="calls" />
          <Box big={stats.judged ? `${stats.hits}/${stats.judged}` : '–'} small="hits" />
        </Row>
      ) : null}
      {theirs.map((c) => (
        <CallCard key={c.address} c={c} health={health} finals={finals} now={now} me={address} />
      ))}
      {!theirs.length ? (
        <Card>
          <T v="body">No calls from this wallet yet.</T>
        </Card>
      ) : null}
    </Screen>
  );
}

function Box({ big, small }: { big: string; small: string }) {
  return (
    <Card style={{ flex: 1, padding: space.md, alignItems: 'center' }}>
      <Text style={styles.big}>{big}</Text>
      <T v="tiny">{small}</T>
    </Card>
  );
}

const styles = StyleSheet.create({ big: { fontFamily: fonts.display, fontSize: 20, color: colors.navy } });
