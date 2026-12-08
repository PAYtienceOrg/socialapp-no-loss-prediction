// Feed: every call on the PAYtience program, newest first, like FOMO's trade feed. A switch at the
// top right shows everyone's calls or only the callers you follow.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { CallRow, useNow } from '@/components/calls';
import { Chip, Empty, Screen, T, Toggle, TopBar } from '@/components/ui';
import { refreshFeed, useFeed } from '@/lib/feed';
import { useFollowing } from '@/lib/follow';
import { useMe } from '@/lib/me';
import { colors, space } from '@/theme';

type Scope = 'all' | 'following';

export default function FeedScreen() {
  const params = useLocalSearchParams<{ asset?: string }>();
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
    return [...xs].sort((a, b) => (b.calledAt ?? 0) - (a.calledAt ?? 0) || b.endsAt - a.endsAt);
  }, [calls, scope, following, asset]);

  return (
    <Screen tabs>
      <TopBar
        title="Feed"
        right={
          <Toggle<Scope>
            items={[
              { key: 'all', label: 'Everyone' },
              { key: 'following', label: following.length ? `Following ${following.length}` : 'Following' },
            ]}
            value={scope}
            onChange={setScope}
          />
        }
      />
      {asset ? (
        <View style={{ flexDirection: 'row', paddingBottom: space.sm }}>
          <Chip label={`${asset}  ✕`} selected onPress={() => router.setParams({ asset: '' })} />
        </View>
      ) : null}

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
          title="Nothing here yet"
          body={asset ? `No ${asset} calls${scope === 'following' ? ' from people you follow' : ''} yet.` : 'Calls show up here as people make them.'}
          mood="sleepy"
          prop="zzz"
        />
      ) : (
        list.map((c) => <CallRow key={c.address} c={c} health={health} finals={finals} now={now} me={address} />)
      )}
    </Screen>
  );
}
