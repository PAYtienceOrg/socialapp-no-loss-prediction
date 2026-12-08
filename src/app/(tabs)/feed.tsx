// Feed: every call on the PAYtience program, newest first, like FOMO's trade feed.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { CallRow, useNow } from '@/components/calls';
import { Chip, Empty, Screen, Segmented, T, TopBar } from '@/components/ui';
import { refreshFeed, statusOf, useFeed } from '@/lib/feed';
import { useFollowing } from '@/lib/follow';
import { useMe } from '@/lib/me';
import { colors, space } from '@/theme';

type Show = 'latest' | 'live' | 'hit';
type Scope = 'all' | 'following';

export default function FeedScreen() {
  const params = useLocalSearchParams<{ asset?: string; show?: string }>();
  const show: Show = params.show === 'live' || params.show === 'hit' ? params.show : 'latest';
  const asset = params.asset || null;
  const [scope, setScope] = useState<Scope>('all');
  const { status, error, health, calls, finals } = useFeed();
  const { address } = useMe();
  const { list: following } = useFollowing();
  const now = useNow(15_000);

  const list = useMemo(() => {
    let xs = calls;
    if (scope === 'following') xs = xs.filter((c) => following.includes(c.user));
    if (asset) xs = xs.filter((c) => c.asset === asset);
    if (show === 'live') return xs.filter((c) => c.endsAt > now).sort((a, b) => a.endsAt - b.endsAt);
    if (show === 'hit') return xs.filter((c) => statusOf(c, health, finals, now).kind === 'hit').sort((a, b) => b.endsAt - a.endsAt);
    return [...xs].sort((a, b) => (b.calledAt ?? 0) - (a.calledAt ?? 0) || b.endsAt - a.endsAt);
  }, [calls, scope, following, asset, show, health, finals, now]);

  const setShow = (s: Show) => router.setParams({ show: s === 'latest' ? '' : s });

  return (
    <Screen tabs>
      <TopBar title="Feed" />
      <Segmented<Scope>
        items={[
          { key: 'all', label: 'Everyone' },
          { key: 'following', label: following.length ? `Following (${following.length})` : 'Following' },
        ]}
        value={scope}
        onChange={setScope}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingBottom: space.sm }}>
        <Chip label="✨ Latest" selected={show === 'latest'} onPress={() => setShow('latest')} />
        <Chip label="⏳ Live" selected={show === 'live'} onPress={() => setShow('live')} />
        <Chip label="🎯 Called it" selected={show === 'hit'} onPress={() => setShow('hit')} />
        {asset ? <Chip label={`${asset}  ✕`} selected onPress={() => router.setParams({ asset: '' })} /> : null}
      </ScrollView>

      {status === 'loading' ? (
        <View style={{ alignItems: 'center', paddingVertical: space.xxl, gap: space.sm }}>
          <ActivityIndicator color={colors.text} />
          <T v="small">Reading calls from Solana…</T>
        </View>
      ) : status === 'error' && !calls.length ? (
        <Empty title={error ?? 'Can’t reach Solana right now.'} mood="worried" prop="sweat" action="Try again" onAction={() => void refreshFeed()} />
      ) : scope === 'following' && !following.length ? (
        <Empty
          title="You’re not following anyone yet"
          body="Follow callers from the leaderboard or their profile, and their calls show up here."
          mood="happy"
          action="Find callers"
          onAction={() => router.navigate('/leaderboard' as Href)}
        />
      ) : list.length === 0 ? (
        <Empty
          title={show === 'hit' ? 'No hits judged yet' : 'Nothing here yet'}
          body={show === 'hit' ? 'Ended calls show up here once the price at the end is in.' : 'Try another filter.'}
          mood="sleepy"
          prop="zzz"
        />
      ) : (
        list.map((c) => <CallRow key={c.address} c={c} health={health} finals={finals} now={now} me={address} />)
      )}
    </Screen>
  );
}
