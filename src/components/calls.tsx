// The pieces every screen shows calls and callers with: avatars, coin logos, status, and the dense
// rows of the feed, leaderboard and coin lists.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { T, tap } from '@/components/ui';
import { BASE_MARK, LOGOS } from '@/data/logos';
import { isBaseAsset } from '@/live/base';
import { statusOf, verb, type Call, type CallerStats, type Dir, type Final, type Status } from '@/lib/feed';
import { ago, day, money, pct, timeLeft, usd } from '@/lib/format';
import { caller, handle } from '@/lib/nick';
import { colors, fonts, radius, space } from '@/theme';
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

export const dirColor = (d: Dir) => (d === 'dip' ? colors.dip : colors.rise);

export function Avatar({ address, size = 40 }: { address: string; size?: number }) {
  const c = caller(address);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.52, lineHeight: size * 0.68 }}>{c.emoji}</Text>
    </View>
  );
}

export function CallerName({ address, you, v = 'bodyBold' }: { address: string; you?: boolean; v?: 'bodyBold' | 'h3' | 'h1' }) {
  const c = caller(address);
  return (
    <T v={v} numberOfLines={1}>
      {c.name}
      {you ? (
        <T v="tiny" color={colors.accent}>
          {'  '}you
        </T>
      ) : null}
    </T>
  );
}

export function AssetLogo({ asset, size = 36 }: { asset: string; size?: number }) {
  const src = LOGOS[asset];
  const mark = Math.max(9, Math.round(size * 0.42));
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {src ? (
          <Image source={src} style={{ width: size, height: size }} contentFit="cover" />
        ) : (
          <Text style={{ fontFamily: fonts.display, fontSize: size * 0.42, color: colors.onLight }}>{asset.slice(0, 1)}</Text>
        )}
      </View>
      {isBaseAsset(asset) ? (
        <Image
          source={BASE_MARK}
          accessibilityLabel="on Base"
          style={{ position: 'absolute', right: -mark * 0.2, bottom: -mark * 0.2, width: mark, height: mark, borderRadius: mark / 2, borderWidth: 1.5, borderColor: colors.white }}
        />
      ) : null}
    </View>
  );
}

/** FOMO-style action tag next to a name: "Dip" in violet or "Rise" in amber. */
export function DirBadge({ dir }: { dir: Dir }) {
  return (
    <View style={[styles.tag, { backgroundColor: dir === 'dip' ? colors.dipSoft : colors.riseSoft }]}>
      <Text style={[styles.tagText, { color: dirColor(dir) }]}>{dir === 'dip' ? '⬇ Dip' : '⬆ Rise'}</Text>
    </View>
  );
}

export function statusLook(s: Status, now: number, endsAt: number): { label: string; bg: string; fg: string } {
  switch (s.kind) {
    case 'live':
      return s.hitting ? { label: '🎯 Hitting now', bg: colors.rewardSoft, fg: colors.reward } : { label: `⏳ ${timeLeft(endsAt - now)} left`, bg: colors.surface3, fg: colors.textDim };
    case 'waiting':
      return { label: '⏸ Final price soon', bg: colors.warnSoft, fg: colors.warn };
    case 'hit':
      return { label: '🎯 Called it', bg: colors.coin, fg: colors.onLight };
    case 'missed':
      return { label: 'Missed · paid anyway', bg: colors.surface3, fg: colors.textDim };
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

/** "SOL is $58.80: needs to fall 6.5% more" */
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
      <T v={size} color={dirColor(c.dir)}>
        {c.dir === 'dip' ? '⬇' : '⬆'} {c.asset} {verb(c.dir)}
      </T>{' '}
      {usd(c.target)}
    </T>
  );
}

function CopyPill({ c }: { c: Call }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Copy ${caller(c.user).name}'s call`}
      hitSlop={6}
      onPress={() => {
        tap('medium');
        router.push(`/copy/${c.address}`);
      }}
      style={({ pressed }) => [styles.copyPill, pressed && { opacity: 0.8 }]}>
      <Text style={styles.copyText}>Copy</Text>
    </Pressable>
  );
}

/** One call in a feed: who called what, when, and what they were paid. Like a trade in FOMO's feed. */
export function CallRow({
  c,
  health,
  finals,
  now,
  me,
  copy = true,
}: {
  c: Call;
  health: DeskHealth | null;
  finals: Record<string, Final>;
  now: number;
  me?: string | null;
  copy?: boolean;
}) {
  const s = statusOf(c, health, finals, now);
  const look = statusLook(s, now, c.endsAt);
  // rows are narrow on phones: "by Dec 18 · ⏳ 9d 14h"
  const label = s.kind === 'live' && !s.hitting ? `⏳ ${timeLeft(c.endsAt - now)}` : s.kind === 'missed' ? 'Missed, still paid' : look.label;
  const mine = c.user === me;
  const open = () => router.push(`/c/${c.address}`);
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="link" accessibilityLabel={`${caller(c.user).name}'s profile`} onPress={() => router.push(`/caller/${c.user}`)}>
        <Avatar address={c.user} size={36} />
      </Pressable>
      <View style={{ flex: 1, gap: space.sm }}>
        <View style={styles.head}>
          <Pressable accessibilityRole="link" onPress={open} style={styles.headText}>
            <Text style={styles.name} numberOfLines={1}>
              {caller(c.user).name}
            </Text>
            {mine ? <Text style={styles.you}>you</Text> : null}
            <DirBadge dir={c.dir} />
            <Text style={styles.time}>{c.calledAt ? ago(c.calledAt, now) : ''}</Text>
          </Pressable>
          {copy && !mine && now < c.endsAt ? <CopyPill c={c} /> : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Open this call" onPress={open} style={({ pressed }) => [styles.inner, pressed && { backgroundColor: colors.surface3 }]}>
          <AssetLogo asset={c.asset} size={30} />
          <View style={{ flex: 1 }}>
            <Text style={styles.callText} numberOfLines={1}>
              {c.asset} <Text style={{ color: dirColor(c.dir) }}>{verb(c.dir)}</Text> {usd(c.target)}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              by {day(c.endsAt).replace(/^\w+, /, '')} · <Text style={{ color: look.fg === colors.onLight ? colors.coin : look.fg }}>{label}</Text>
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.reward}>+{money(c.reward)}</Text>
            <Text style={styles.tiny}>paid upfront</Text>
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const MEDALS = ['🥇', '🥈', '🥉'];

/** One caller on the leaderboard: rank, name, record, what they were paid and the coins they call. */
export function CallerRow({ r, rank, me, assets }: { r: CallerStats; rank: number; me?: string | null; assets: string[] }) {
  const you = r.address === me;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${caller(r.address).name}, rank ${rank}`}
      onPress={() => {
        tap();
        router.push(`/caller/${r.address}`);
      }}
      style={({ pressed }) => [styles.callerRow, you && { backgroundColor: colors.accentSoft }, pressed && { backgroundColor: colors.surface2 }]}>
      <Text style={[styles.rank, rank > 3 && { fontSize: 14, color: colors.textDim }]}>{MEDALS[rank - 1] ?? `${rank}.`}</Text>
      <Avatar address={r.address} size={40} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {caller(r.address).name}
          {you ? <Text style={styles.you}>{'  '}you</Text> : null}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {handle(r.address)} · {r.calls} call{r.calls === 1 ? '' : 's'}
          {r.judged ? ` · hit ${r.hits}/${r.judged}` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text style={styles.reward}>+{money(r.earned)}</Text>
        <View style={{ flexDirection: 'row' }}>
          {assets.slice(0, 4).map((a, i) => (
            <View key={a} style={{ marginLeft: i ? -5 : 0, borderRadius: 9, borderWidth: 1.5, borderColor: colors.bg }}>
              <AssetLogo asset={a} size={15} />
            </View>
          ))}
        </View>
      </View>
    </Pressable>
  );
}

/** A coin in a list: price, and how the crowd is calling it right now. */
export function AssetRow({ asset, spot, dip, rise, onPress }: { asset: string; spot: number | null; dip: number; rise: number; onPress: () => void }) {
  const total = dip + rise;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${asset} calls`}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.assetRow, pressed && { backgroundColor: colors.surface2 }]}>
      <AssetLogo asset={asset} size={36} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{asset}</Text>
        <Text style={styles.sub}>{total ? `${total} live call${total === 1 ? '' : 's'}` : 'No live calls yet'}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 3 }}>
        <Text style={styles.price}>{spot != null ? usd(spot) : '–'}</Text>
        {total ? (
          <Text style={styles.tiny}>
            <Text style={{ color: colors.dip }}>⬇{dip}</Text>
            {'  '}
            <Text style={{ color: colors.rise }}>⬆{rise}</Text>
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** A tall card for a horizontal strip, like FOMO's "Weekly top trades". */
export function TopCallCard({ c }: { c: Call }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${caller(c.user).name}: ${c.asset} ${verb(c.dir)} ${usd(c.target)}`}
      onPress={() => {
        tap();
        router.push(`/c/${c.address}`);
      }}
      style={({ pressed }) => [styles.topCard, pressed && { backgroundColor: colors.surface2 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Avatar address={c.user} size={20} />
        <Text style={[styles.sub, { color: colors.text, flex: 1, marginTop: 0 }]} numberOfLines={1}>
          {caller(c.user).name}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <AssetLogo asset={c.asset} size={22} />
        <Text style={styles.reward}>+{money(c.reward)}</Text>
      </View>
      <Text style={styles.tiny} numberOfLines={1}>
        <Text style={{ color: dirColor(c.dir) }}>
          {c.dir === 'dip' ? '⬇' : '⬆'} {c.asset}
        </Text>{' '}
        {usd(c.target)} · {pct(c.rewardPct)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 12 },
  tag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  tagText: { fontFamily: fonts.bodyBold, fontSize: 11 },
  row: { flexDirection: 'row', gap: space.md, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 26 },
  headText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text, flexShrink: 1 },
  you: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.accent },
  time: { fontFamily: fonts.body, fontSize: 12, color: colors.textFaint },
  inner: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 10 },
  callText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.textDim, marginTop: 1 },
  tiny: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint },
  reward: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.reward, fontVariant: ['tabular-nums'] },
  price: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text, fontVariant: ['tabular-nums'] },
  copyPill: { backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 5 },
  copyText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.onLight },
  callerRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, paddingHorizontal: space.sm, borderRadius: radius.md },
  rank: { width: 28, textAlign: 'center', fontSize: 20, fontFamily: fonts.bodyBold },
  assetRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, paddingHorizontal: space.sm, borderRadius: radius.md },
  topCard: { width: 156, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: space.md, gap: 8 },
});
