// A caller's profile, shared by the Profile tab (your own) and /caller/<wallet> (anyone's):
// who they are, their record, and their live and ended calls. Your own also shows your test balance.
import { useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Avatar, CallRow, useNow } from '@/components/calls';
import { Button, Empty, Row, Segmented, T } from '@/components/ui';
import { leaderboard, useFeed } from '@/lib/feed';
import { toggleFollow, useFollowing } from '@/lib/follow';
import { money, qty, short, usd } from '@/lib/format';
import { claimTestMoney, faucetWait, refreshBalances, useMe } from '@/lib/me';
import { caller, handle } from '@/lib/nick';
import { explorerAddr } from '@/live/config';
import { colors, fonts, radius, space } from '@/theme';

type Tab = 'live' | 'ended';

export function ProfileView({ address, self }: { address: string; self?: boolean }) {
  const { calls, health, finals } = useFeed();
  const me = useMe();
  const { list: following } = useFollowing();
  const now = useNow(15_000);
  const [tab, setTab] = useState<Tab>('live');

  const theirs = useMemo(() => calls.filter((c) => c.user === address).sort((a, b) => (b.calledAt ?? 0) - (a.calledAt ?? 0) || b.endsAt - a.endsAt), [calls, address]);
  const stats = useMemo(() => leaderboard(theirs, finals, now)[0], [theirs, finals, now]);
  const rank = useMemo(() => leaderboard(calls, finals, now).findIndex((r) => r.address === address) + 1, [calls, finals, now, address]);
  const live = theirs.filter((c) => c.endsAt > now);
  const ended = theirs.filter((c) => c.endsAt <= now);
  const shown = tab === 'live' ? live : ended;
  const isFollowing = following.includes(address);

  return (
    <>
      <View style={styles.head}>
        <Avatar address={address} size={72} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.name} numberOfLines={1}>
            {caller(address).name}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {handle(address)} ·{' '}
            <Text style={{ color: colors.accent }} onPress={() => void Linking.openURL(explorerAddr(address))} accessibilityRole="link">
              {short(address)} ↗
            </Text>
          </Text>
          {rank > 0 ? <Text style={styles.rank}>#{rank} on the leaderboard</Text> : null}
        </View>
      </View>

      {!self ? (
        <Button
          small
          kind={isFollowing ? 'secondary' : 'sun'}
          title={isFollowing ? 'Following ✓' : 'Follow'}
          onPress={() => toggleFollow(address)}
          style={{ marginTop: space.md }}
        />
      ) : null}

      <View style={styles.stats}>
        <Stat big={`+${money(stats?.earned ?? 0)}`} small="paid upfront" color={colors.reward} />
        <Stat big={String(stats?.calls ?? 0)} small={stats?.calls === 1 ? 'call' : 'calls'} />
        <Stat big={stats?.judged ? `${stats.hits}/${stats.judged}` : '–'} small="hits" />
      </View>

      {self ? <Balances /> : null}

      <View style={{ marginTop: space.lg }}>
        <Segmented<Tab>
          items={[
            { key: 'live', label: `Live (${live.length})` },
            { key: 'ended', label: `Ended (${ended.length})` },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {shown.map((c) => (
        <CallRow key={c.address} c={c} health={health} finals={finals} now={now} me={me.address} copy={!self} />
      ))}
      {!shown.length ? (
        <Empty
          title={tab === 'live' ? (self ? 'No live calls yet' : 'No live calls right now') : 'No ended calls yet'}
          body={self && tab === 'live' ? 'Copy a call from the feed: it takes one hold.' : undefined}
          mood={tab === 'live' ? 'thinking' : 'sleepy'}
        />
      ) : null}
    </>
  );
}

function Stat({ big, small, color = colors.text }: { big: string; small: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statBig, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {big}
      </Text>
      <Text style={styles.statSmall}>{small}</Text>
    </View>
  );
}

/** Your device wallet's test money, with the faucet button (FOMO's "Deposit"). */
function Balances() {
  const { balances } = useMe();
  const { health } = useFeed();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const usdc = health?.usdc_mint && balances ? (balances.byMint[health.usdc_mint] ?? 0) : 0;
  const coins = (health?.assets ?? []).filter((a) => a.mint && balances && (balances.byMint[a.mint] ?? 0) > 0).map((a) => ({ asset: a.asset, amount: balances?.byMint[a.mint as string] ?? 0 }));
  const wait = faucetWait('USDC');

  return (
    <View style={styles.card}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="label">Test money on this device</T>
        <T v="tiny" color={colors.accent} onPress={() => void refreshBalances()} accessibilityRole="button">
          Refresh
        </T>
      </Row>
      <Line k="USDC" v={usd(usdc)} />
      <Line k="SOL" v={qty(balances?.sol ?? 0)} />
      {coins.map((c) => (
        <Line key={c.asset} k={c.asset} v={qty(c.amount)} />
      ))}
      <Button
        small
        title={busy ? 'Getting test money… (up to 30 s)' : wait > 0 ? `More test USDC in ${Math.ceil(wait / 60_000)} min` : 'Get 1,000 test USDC'}
        loading={busy}
        disabled={busy || wait > 0}
        style={{ marginTop: space.md }}
        onPress={async () => {
          setBusy(true);
          setMsg(null);
          try {
            await claimTestMoney('USDC');
            setMsg('1,000 test USDC is on its way. Go copy a call!');
          } catch (e) {
            setMsg(e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(false);
          }
        }}
      />
      {msg ? (
        <T v="small" style={{ marginTop: space.sm }}>
          {msg}
        </T>
      ) : null}
      <T v="tiny" style={{ marginTop: space.sm }}>
        Solana devnet only. This wallet lives on this device.
      </T>
    </View>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
      <T v="small">{k}</T>
      <Text style={styles.bal}>{v}</Text>
    </Row>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.xs },
  name: { fontFamily: fonts.bodyBold, fontSize: 22, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 13, color: colors.textDim },
  rank: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.coin },
  stats: { flexDirection: 'row', gap: space.sm, marginTop: space.lg },
  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingVertical: space.md, paddingHorizontal: space.sm, alignItems: 'center', gap: 2 },
  statBig: { fontFamily: fonts.bodyBold, fontSize: 18, fontVariant: ['tabular-nums'] },
  statSmall: { fontFamily: fonts.body, fontSize: 12, color: colors.textDim },
  card: { marginTop: space.lg, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: space.lg },
  bal: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text, fontVariant: ['tabular-nums'] },
});
