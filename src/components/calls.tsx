// The pieces every screen shows a call with: avatar, coin logo, status pill and the call card.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Card, Row, T, tap } from '@/components/ui';
import { LOGOS } from '@/data/logos';
import { arrow, statusOf, verb, type Call, type Crowd, type Final, type Status } from '@/lib/feed';
import { ago, day, money, pct, timeLeft, usd } from '@/lib/format';
import { caller } from '@/lib/nick';
import { colors, fonts, radius, space, sticker } from '@/theme';
import type { DeskHealth } from '@/live/api';

/** The current time, ticking every `everyMs`. */
export function useNow(everyMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

export function Avatar({ address, size = 40 }: { address: string; size?: number }) {
  const c = caller(address);
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.navy }]}>
      <Text style={{ fontSize: size * 0.52, lineHeight: size * 0.68 }}>{c.emoji}</Text>
    </View>
  );
}

export function CallerName({ address, you, v = 'bodyBold' }: { address: string; you?: boolean; v?: 'bodyBold' | 'h3' | 'h1' }) {
  const c = caller(address);
  return (
    <T v={v} numberOfLines={1}>
      {c.name}
      <T v="tiny" color={colors.faint}>
        {' '}
        ·{c.tag}
      </T>
      {you ? (
        <T v="tiny" color={colors.blue}>
          {'  '}you
        </T>
      ) : null}
    </T>
  );
}

export function AssetLogo({ asset, size = 36 }: { asset: string; size?: number }) {
  const src = LOGOS[asset];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.paper, borderWidth: 2, borderColor: colors.navy, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {src ? (
        <Image source={src} style={{ width: size - 4, height: size - 4 }} contentFit="cover" />
      ) : (
        <Text style={{ fontFamily: fonts.display, fontSize: size * 0.42, color: colors.navy }}>{asset.slice(0, 1)}</Text>
      )}
    </View>
  );
}

export function statusLook(s: Status, now: number, endsAt: number): { label: string; bg: string; fg: string } {
  switch (s.kind) {
    case 'live':
      return s.hitting ? { label: '🎯 Hitting now', bg: colors.keepSoft, fg: colors.navy } : { label: `⏳ ${timeLeft(endsAt - now)}`, bg: colors.blueSoft, fg: colors.navy };
    case 'waiting':
      return { label: '⏸ Final price soon', bg: colors.warnSoft, fg: colors.warn };
    case 'hit':
      return { label: '🎯 Called it!', bg: colors.coin, fg: colors.navy };
    case 'missed':
      return { label: '💸 Missed, paid anyway', bg: colors.pink, fg: colors.navy };
  }
}

export function StatusPill({ status, now, endsAt }: { status: Status; now: number; endsAt: number }) {
  const look = statusLook(status, now, endsAt);
  return (
    <View style={[styles.pill, { backgroundColor: look.bg }]}>
      <Text style={[styles.pillText, { color: look.fg }]}>{look.label}</Text>
    </View>
  );
}

/** "SOL is $58.80 · needs to fall 6.5% more" */
export function progressLine(c: Call, s: Status): string | null {
  if (s.kind === 'live') {
    if (s.spot == null) return null;
    if (s.hitting) return `${c.asset} is ${usd(s.spot)}: past the target right now`;
    const m = Math.abs(s.move ?? 0) * 100;
    return `${c.asset} is ${usd(s.spot)}: needs to ${c.dir === 'dip' ? 'fall' : 'rise'} ${pct(m)} more`;
  }
  if (s.kind === 'hit' || s.kind === 'missed') return `Ended at ${usd(s.final.price)}${s.final.source === 'market' ? ' (market price)' : ''}`;
  return 'Ended · PAYtience posts the final price';
}

export function DirText({ c, size = 'h3' }: { c: Pick<Call, 'dir' | 'asset' | 'target'>; size?: 'h3' | 'h2' | 'h1' }) {
  return (
    <T v={size} numberOfLines={2}>
      <T v={size} color={c.dir === 'dip' ? colors.dip : colors.rise}>
        {arrow(c.dir)} {c.asset} {verb(c.dir)}
      </T>{' '}
      {usd(c.target)}
    </T>
  );
}

export function CallCard({
  c,
  health,
  finals,
  now,
  me,
  showCopy = true,
}: {
  c: Call;
  health: DeskHealth | null;
  finals: Record<string, Final>;
  now: number;
  me?: string | null;
  showCopy?: boolean;
}) {
  const s = statusOf(c, health, finals, now);
  const line = progressLine(c, s);
  const live = s.kind === 'live';
  return (
    <Card style={{ marginBottom: space.lg, padding: space.md }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Open this call" onPress={() => router.push(`/c/${c.address}`)}>
      <Row gap={space.sm}>
        <Avatar address={c.user} size={38} />
        <View style={{ flex: 1 }}>
          <CallerName address={c.user} you={c.user === me} />
          <T v="tiny">{c.calledAt ? `called ${ago(c.calledAt, now)}` : 'called on Solana'}</T>
        </View>
        <StatusPill status={s} now={now} endsAt={c.endsAt} />
      </Row>

      <Row gap={space.md} style={{ marginTop: space.md }}>
        <AssetLogo asset={c.asset} size={42} />
        <View style={{ flex: 1 }}>
          <DirText c={c} />
          <T v="small">by {day(c.endsAt)}</T>
        </View>
      </Row>

      <Row gap={space.sm} style={{ marginTop: space.md, flexWrap: 'wrap' }}>
        <View style={[styles.reward]}>
          <Text style={styles.rewardText}>💰 Paid {money(c.reward)} upfront</Text>
        </View>
        <T v="tiny">
          on {usd(c.stakeUsd)} · {pct(c.rewardPct)}
        </T>
      </Row>

      {line ? (
        <T v="small" style={{ marginTop: space.sm }} numberOfLines={1}>
          {line}
        </T>
      ) : null}
      </Pressable>

      {showCopy ? (
        <Row gap={space.sm} style={{ marginTop: space.md }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tap('medium');
              router.push(`/copy/${c.address}`);
            }}
            style={({ pressed }) => [styles.copyBtn, sticker(pressed ? 0 : 3), pressed && { transform: [{ translateY: 3 }] }]}>
            <Text style={styles.copyText}>{live ? '⚡ Copy this call' : '⚡ Make this call again'}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open"
            onPress={() => router.push(`/c/${c.address}`)}
            style={({ pressed }) => [styles.iconBtn, sticker(pressed ? 0 : 3), pressed && { transform: [{ translateY: 3 }] }]}>
            <Icon name="share" size={18} />
          </Pressable>
        </Row>
      ) : null}
    </Card>
  );
}

export function CrowdStrip({ crowd, selected, onSelect }: { crowd: Crowd[]; selected: string | null; onSelect: (asset: string | null) => void }) {
  if (!crowd.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingVertical: 6, paddingRight: space.lg }}>
      {crowd.map((c) => {
        const on = selected === c.asset;
        const dipShare = c.total ? c.dip / c.total : 0;
        return (
          <Pressable
            key={c.asset}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              tap();
              onSelect(on ? null : c.asset);
            }}
            style={[styles.crowd, sticker(on ? 1 : 3), on && { backgroundColor: colors.navy }]}>
            <Row gap={6}>
              <AssetLogo asset={c.asset} size={24} />
              <Text style={[styles.crowdAsset, on && { color: colors.white }]}>{c.asset}</Text>
            </Row>
            <View style={styles.crowdBar}>
              <View style={{ flex: Math.max(dipShare, 0.0001), backgroundColor: colors.dip }} />
              <View style={{ flex: Math.max(1 - dipShare, 0.0001), backgroundColor: colors.riseFill }} />
            </View>
            <Text style={[styles.crowdNums, on && { color: colors.white }]}>
              ⬇{c.dip} · ⬆{c.rise}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.navy },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 12 },
  reward: { backgroundColor: colors.rewardSoft, borderColor: colors.reward, borderWidth: 2, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  rewardText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.reward },
  copyBtn: { flex: 1, minHeight: 44, borderRadius: radius.pill, backgroundColor: colors.coin, alignItems: 'center', justifyContent: 'center' },
  copyText: { fontFamily: fonts.display, fontSize: 16, color: colors.navy },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  crowd: { backgroundColor: colors.paper, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 8, gap: 6, minWidth: 92 },
  crowdAsset: { fontFamily: fonts.display, fontSize: 15, color: colors.navy },
  crowdBar: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.navy },
  crowdNums: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.navy },
});
