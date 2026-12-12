import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { AgentBadge } from '@/components/AgentBadge';
import { Coin } from '@/components/Art';
import { AssetLogo, Avatar, CallerName, DirText, progressLine, StatusPill, useNow } from '@/components/calls';
import { Sprout } from '@/components/Sprout';
import { Button, Card, Divider, Gap, Header, IconButton, Row, Screen, T } from '@/components/ui';
import { statusOf, useFeed } from '@/lib/feed';
import { ago, money, pct, qty, short, usd, when } from '@/lib/format';
import { isMine, useMe } from '@/lib/me';
import { callRef, callUrl, CHAIN_NAME } from '@/lib/links';
import { postOnX, shareCall } from '@/lib/share';
import { isBaseCallId } from '@/live/base';
import { colors, fonts, radius, space } from '@/theme';

export default function CallScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { calls, health, finals, status } = useFeed();
  const me = useMe();
  const now = useNow(1000);
  const [msg, setMsg] = useState<string | null>(null);
  const c = calls.find((x) => x.address === id);

  if (!c) {
    return (
      <Screen header={<Header title="Call" />}>
        <View style={{ alignItems: 'center', paddingTop: space.xxl, gap: space.md }}>
          {status === 'loading' ? <ActivityIndicator color={colors.navy} /> : <Sprout size={120} mood="thinking" />}
          <T v="bodyBold" center>
            {status === 'loading'
              ? `Finding this call on ${isBaseCallId(String(id)) ? 'Base' : 'Solana'}…`
              : isBaseCallId(String(id))
                ? 'This call isn’t on Base Sepolia.'
                : 'This call isn’t on Solana devnet.'}
          </T>
          {status !== 'loading' ? <Button small title="See all calls" onPress={() => router.replace('/feed' as Href)} /> : null}
        </View>
      </Screen>
    );
  }

  const s = statusOf(c, health, finals, now);
  const mine = isMine(c.user, me);
  const sprout =
    s.kind === 'hit'
      ? { mood: 'excited' as const, pose: 'cheer' as const, prop: 'sign' as const, text: 'Called it!' }
      : s.kind === 'missed'
        ? { mood: 'laugh' as const, pose: 'hold' as const, prop: 'coin' as const, text: '' }
        : s.kind === 'waiting'
          ? { mood: 'sleepy' as const, pose: 'idle' as const, prop: 'zzz' as const, text: '' }
          : s.hitting
            ? { mood: 'excited' as const, pose: 'point' as const, prop: 'sparkles' as const, text: '' }
            : { mood: 'determined' as const, pose: 'idle' as const, prop: 'none' as const, text: '' };
  const lockText = c.dir === 'dip' ? `${usd(c.stake)} USDC` : `${qty(c.stake)} ${c.asset}`;

  return (
    <Screen
      header={
        <Header
          title="Call"
          right={
            <IconButton
              icon="share"
              label="Share"
              onPress={async () => {
                const r = await shareCall(c, mine);
                setMsg(r === 'copied' ? 'Link copied. Paste it anywhere.' : r === 'failed' ? 'Couldn’t share from here.' : null);
              }}
            />
          }
        />
      }
      footer={
        <View style={{ gap: space.sm }}>
          {msg ? (
            <T v="small" center>
              {msg}
            </T>
          ) : null}
          <Button title={now < c.endsAt ? '⚡ Copy this call' : '⚡ Make this call again'} kind="sun" onPress={() => router.push(`/copy/${c.address}`)} />
        </View>
      }>
      <Card style={{ marginTop: space.sm }}>
        <Row gap={space.sm}>
          <Pressable onPress={() => router.push(`/caller/${c.user}`)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flex: 1 }}>
            <Avatar address={c.user} size={42} />
            <View style={{ flex: 1 }}>
              <CallerName address={c.user} you={mine} />
              <T v="tiny">{c.calledAt ? `called ${ago(c.calledAt, now)}` : 'called on Solana'}</T>
            </View>
          </Pressable>
          <StatusPill status={s} now={now} endsAt={c.endsAt} />
        </Row>
        <Row gap={space.md} style={{ marginTop: space.lg, alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Row gap={space.sm}>
              <AssetLogo asset={c.asset} size={34} />
              <T v="label">by {when(c.endsAt)}</T>
            </Row>
            <DirText c={c} size="h1" />
          </View>
          <Sprout size={96} mood={sprout.mood} pose={sprout.pose} prop={sprout.prop} signText={sprout.text || undefined} />
        </Row>
        <View style={styles.payBox}>
          <Coin size={28} />
          <Text style={styles.payText}>Paid {money(c.reward)} upfront</Text>
          <T v="tiny">{pct(c.rewardPct)}</T>
        </View>
        {now < c.endsAt ? (
          <View style={styles.countdown}>
            <T v="label">Ends in</T>
            <Text style={styles.countdownText}>{countdown(c.endsAt - now)}</Text>
          </View>
        ) : null}
        <T v="small" style={{ marginTop: space.md }}>
          {progressLine(c, s)}
        </T>
        {(s.kind === 'hit' || s.kind === 'missed') && s.final.source === 'market' ? (
          <T v="tiny" style={{ marginTop: 4 }}>
            Judged by the market price when it ended. PAYtience hasn’t posted the final price on chain yet.
          </T>
        ) : null}
      </Card>

      <Gap />
      <Card flat color={colors.cream}>
        <T v="label" style={{ marginBottom: space.sm }}>
          How this call ends
        </T>
        <T v="body">
          <T v="bodyBold" color={c.dir === 'dip' ? colors.dip : colors.rise}>
            If it hits
          </T>{' '}
          ({c.asset} at or {c.dir === 'dip' ? 'below' : 'above'} {usd(c.target)}):{' '}
          {c.dir === 'dip' ? `they buy ${qty(c.stake / c.target)} ${c.asset} at ${usd(c.target)}.` : `they sell ${qty(c.stake)} ${c.asset} at ${usd(c.target)}.`}
        </T>
        <Gap h={space.sm} />
        <T v="body">
          <T v="bodyBold">If it misses:</T> the {lockText} comes back.
        </T>
        <Gap h={space.sm} />
        <T v="bodyBold" color={colors.reward}>
          Either way the {money(c.reward)} is theirs. No liquidations.
        </T>
      </Card>

      <Gap />
      <Card flat>
        <Fact k="Locked" v={lockText} />
        <Divider />
        <Fact k="Ends" v={when(c.endsAt)} />
        <Divider />
        <Fact k="Market maker" v={short(c.marketMaker)} />
        <Divider />
        <Pressable onPress={() => void Linking.openURL(callUrl(c))} accessibilityRole="link">
          <Fact k={`On ${CHAIN_NAME[c.chain]}`} v={`${c.chain === 'base' ? callRef(c) : short(c.address)} ↗`} link />
        </Pressable>
      </Card>
      <Gap />
      <AgentBadge pubkey={c.marketMaker} />
      <Gap />
      <Button title="Post on X" kind="secondary" onPress={() => postOnX(c, mine)} />
    </Screen>
  );
}

function countdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d > 0 ? `${d}d ` : ''}${pad(h)}:${pad(m)}:${pad(s % 60)}`;
}

function Fact({ k, v, link }: { k: string; v: string; link?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <T v="small">{k}</T>
      <T v="smallBold" color={link ? colors.blue : colors.ink}>
        {v}
      </T>
    </Row>
  );
}

const styles = StyleSheet.create({
  payBox: { marginTop: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.rewardSoft, borderRadius: radius.md, borderWidth: 2, borderColor: colors.reward, padding: space.md },
  payText: { flex: 1, fontFamily: fonts.display, fontSize: 20, color: colors.reward },
  countdown: { marginTop: space.md, alignItems: 'center', backgroundColor: colors.surface2, borderRadius: radius.md, paddingVertical: space.sm },
  countdownText: { fontFamily: fonts.bodyBold, fontSize: 30, color: colors.white, fontVariant: ['tabular-nums'] },
});
