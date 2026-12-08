// Leaderboard, three ways like FOMO's: Traders (callers by what they were paid upfront), Positions
// (the single calls that paid the most) and Clans (callers grouped by their animal), over a time range.
// The Following switch at the top right narrows all three to you and the callers you follow.
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AssetLogo, Avatar, CallerRow, dirColor, statusLook, useNow } from '@/components/calls';
import { Button, Chip, Empty, LabeledSwitch, Row, Screen, Segmented, T, TopBar, tap } from '@/components/ui';
import { finalKey, leaderboard, statusOf, useFeed, verb, type Call } from '@/lib/feed';
import { day, money, timeLeft, usd } from '@/lib/format';
import { useFollowing } from '@/lib/follow';
import { useMe } from '@/lib/me';
import { caller, clanOf } from '@/lib/nick';
import { colors, fonts, radius, space } from '@/theme';

type Range = 'all' | '30d' | '7d' | '24h';
type Board = 'traders' | 'positions' | 'clans';
const DAY = 86_400_000;
const RANGE_MS: Record<Exclude<Range, 'all'>, number> = { '30d': 30 * DAY, '7d': 7 * DAY, '24h': DAY };
const RANGES: { key: Range; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: '30d', label: '30d' },
  { key: '7d', label: '7d' },
  { key: '24h', label: '24h' },
];
const MEDALS = ['🥇', '🥈', '🥉'];

type ClanRow = { key: string; name: string; emoji: string; members: string[]; calls: number; earned: number; hits: number; judged: number };

export default function LeaderboardScreen() {
  const [board, setBoard] = useState<Board>('traders');
  const [range, setRange] = useState<Range>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [onlyFollowing, setOnlyFollowing] = useState(false);
  const { list: following } = useFollowing();
  const { calls, finals, health } = useFeed();
  const { address } = useMe();
  const now = useNow(30_000);

  const inRange = useMemo(() => {
    let xs = range === 'all' ? calls : calls.filter((c) => c.calledAt != null && c.calledAt >= now - RANGE_MS[range]);
    if (onlyFollowing) xs = xs.filter((c) => following.includes(c.user) || c.user === address);
    return xs;
  }, [calls, range, now, onlyFollowing, following, address]);
  const all = useMemo(() => leaderboard(inRange, finals, now), [inRange, finals, now]);
  const assetsBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of inRange) {
      const xs = m.get(c.user) ?? [];
      if (!xs.includes(c.asset)) xs.push(c.asset);
      m.set(c.user, xs);
    }
    return m;
  }, [inRange]);
  const positions = useMemo(() => [...inRange].sort((a, b) => b.reward - a.reward).slice(0, 50), [inRange]);
  const clans = useMemo(() => {
    const by = new Map<string, ClanRow>();
    for (const c of inRange) {
      const k = clanOf(c.user);
      const r = by.get(k.key) ?? { key: k.key, name: k.name, emoji: k.emoji, members: [], calls: 0, earned: 0, hits: 0, judged: 0 };
      if (!r.members.includes(c.user)) r.members.push(c.user);
      r.calls += 1;
      r.earned += c.reward;
      if (c.endsAt <= now) {
        const f = finals[finalKey(c)];
        if (f) {
          r.judged += 1;
          if (c.dir === 'dip' ? f.price <= c.target : f.price >= c.target) r.hits += 1;
        }
      }
      by.set(k.key, r);
    }
    return [...by.values()].sort((a, b) => b.earned - a.earned);
  }, [inRange, finals, now]);

  const myIdx = address ? all.findIndex((r) => r.address === address) : -1;
  const myClan = address ? clanOf(address) : null;
  const myClanIdx = myClan ? clans.findIndex((c) => c.key === myClan.key) : -1;

  const rangeWord = (onlyFollowing ? ' among people you follow' : '') + (range === 'all' ? '' : range === '24h' ? ' in the last day' : ` in the last ${range.replace('d', ' days')}`);

  return (
    <Screen tabs>
      <TopBar title="Leaderboard" right={<LabeledSwitch label="Following" value={onlyFollowing} onChange={setOnlyFollowing} />} />
      <Segmented<Board>
        items={[
          { key: 'traders', label: 'Traders' },
          { key: 'positions', label: 'Positions' },
          { key: 'clans', label: 'Clans' },
        ]}
        value={board}
        onChange={setBoard}
      />
      <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
        <T v="smallBold" color={colors.textDim}>
          {board === 'positions' ? 'Biggest upfront pay' : 'Paid upfront'}
        </T>
        <Row gap={6}>
          {RANGES.map((r) => (
            <Chip key={r.key} label={r.label} selected={range === r.key} onPress={() => setRange(r.key)} />
          ))}
        </Row>
      </Row>

      {onlyFollowing && !following.length ? (
        <Empty
          title="You’re not following anyone yet"
          body="Follow callers from their profile, then compare them here."
          mood="happy"
          action="Show everyone"
          onAction={() => setOnlyFollowing(false)}
        />
      ) : board === 'traders' ? (
        <>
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
                <T v="small">Make or copy a call and you’re ranked by what you’re paid upfront.</T>
              </View>
              <Button small kind="sun" title="Browse calls" onPress={() => router.navigate('/feed' as Href)} />
            </View>
          )}
          <View style={{ marginTop: space.md }}>
            {all.map((r, i) => (
              <CallerRow key={r.address} r={r} rank={i + 1} me={address} assets={assetsBy.get(r.address) ?? []} />
            ))}
          </View>
          {!all.length ? <Empty title={`No callers${rangeWord}`} body="Try a longer range." mood="sleepy" prop="zzz" /> : null}
        </>
      ) : board === 'positions' ? (
        <>
          {positions.map((c, i) => (
            <PositionRow key={c.address} c={c} rank={i + 1} me={address} now={now} status={statusLook(statusOf(c, health, finals, now), now, c.endsAt)} />
          ))}
          {!positions.length ? <Empty title={`No calls${rangeWord}`} body="Try a longer range." mood="sleepy" prop="zzz" /> : null}
        </>
      ) : (
        <>
          {myClan ? (
            <View style={[styles.you, myClanIdx >= 0 && { backgroundColor: colors.accentSoft }]}>
              <View style={styles.clanBadge}>
                <Text style={{ fontSize: 22 }}>{myClan.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <T v="small">You’re in the</T>
                <Text style={styles.rank}>{myClan.name}</Text>
              </View>
              {myClanIdx >= 0 ? <Text style={styles.rank}>#{myClanIdx + 1}</Text> : null}
            </View>
          ) : null}
          <T v="tiny" style={{ marginTop: space.sm }}>
            Every caller joins the clan of their animal. Tap a clan to see its members.
          </T>
          <View style={{ marginTop: space.sm }}>
            {clans.map((k, i) => (
              <View key={k.key}>
                <ClanRowView k={k} rank={i + 1} mine={k.key === myClan?.key} open={open === k.key} onPress={() => setOpen(open === k.key ? null : k.key)} />
                {open === k.key ? (
                  <View style={styles.members}>
                    {all
                      .filter((r) => k.members.includes(r.address))
                      .map((r) => (
                        <CallerRow key={r.address} r={r} rank={all.indexOf(r) + 1} me={address} assets={assetsBy.get(r.address) ?? []} />
                      ))}
                  </View>
                ) : null}
              </View>
            ))}
          </View>
          {!clans.length ? <Empty title={`No clans have called${rangeWord}`} body="Try a longer range." mood="sleepy" prop="zzz" /> : null}
        </>
      )}

      <T v="tiny" center style={{ marginTop: space.lg }}>
        Ranked by what callers were paid upfront. Hits use PAYtience’s posted price, or the market price at the end until one is posted.
      </T>
    </Screen>
  );
}

function PositionRow({ c, rank, me, now, status }: { c: Call; rank: number; me: string | null; now: number; status: { label: string; fg: string } }) {
  const live = c.endsAt > now;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${caller(c.user).name}: ${c.asset} ${verb(c.dir)} ${usd(c.target)}`}
      onPress={() => {
        tap();
        router.push(`/c/${c.address}`);
      }}
      style={({ pressed }) => [styles.row, c.user === me && { backgroundColor: colors.accentSoft }, pressed && { backgroundColor: colors.surface2 }]}>
      <Text style={[styles.medal, rank > 3 && { fontSize: 13, color: colors.textDim }]}>{MEDALS[rank - 1] ?? rank}</Text>
      <View>
        <AssetLogo asset={c.asset} size={36} />
        <View style={styles.mini}>
          <Avatar address={c.user} size={18} />
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {c.asset} <Text style={{ color: dirColor(c.dir) }}>{c.dir === 'dip' ? '⬇' : '⬆'}</Text> {usd(c.target)}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {caller(c.user).name}
          {c.user === me ? ' (you)' : ''} · {live ? `⏳ ${timeLeft(c.endsAt - now)}` : <Text style={{ color: status.fg === colors.onLight ? colors.coin : status.fg }}>{status.label}</Text>}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.paid2}>+{money(c.reward)}</Text>
        <Text style={styles.tiny}>
          {money(c.stakeUsd).replace(/\.00$/, '')} · {day(c.endsAt).replace(/^\w+, /, '')}
        </Text>
      </View>
    </Pressable>
  );
}

function ClanRowView({ k, rank, mine, open, onPress }: { k: ClanRow; rank: number; mine: boolean; open: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={`${k.name}, rank ${rank}`}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, mine && { backgroundColor: colors.accentSoft }, pressed && { backgroundColor: colors.surface2 }]}>
      <Text style={[styles.medal, rank > 3 && { fontSize: 13, color: colors.textDim }]}>{MEDALS[rank - 1] ?? rank}</Text>
      <View style={styles.clanBadge}>
        <Text style={{ fontSize: 20 }}>{k.emoji}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {k.name}
          {mine ? <Text style={styles.you2}>{'  '}yours</Text> : null}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {k.members.length} member{k.members.length === 1 ? '' : 's'} · {k.calls} call{k.calls === 1 ? '' : 's'}
          {k.judged ? ` · hit ${k.hits}/${k.judged}` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text style={styles.paid2}>+{money(k.earned)}</Text>
        <View style={{ flexDirection: 'row' }}>
          {k.members.slice(0, 4).map((m, i) => (
            <View key={m} style={{ marginLeft: i ? -6 : 0, borderRadius: 10, borderWidth: 1.5, borderColor: colors.bg }}>
              <Avatar address={m} size={16} />
            </View>
          ))}
        </View>
      </View>
      <Text style={styles.chev}>{open ? '▾' : '▸'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  you: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: space.md },
  rank: { fontFamily: fonts.bodyBold, fontSize: 22, color: colors.text },
  paid: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.reward },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, paddingHorizontal: space.sm, borderRadius: radius.md },
  medal: { width: 26, textAlign: 'center', fontSize: 20, fontFamily: fonts.bodyBold },
  mini: { position: 'absolute', right: -5, bottom: -4, borderRadius: 10, borderWidth: 1.5, borderColor: colors.bg },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.textDim, marginTop: 1 },
  tiny: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint },
  paid2: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.reward, fontVariant: ['tabular-nums'] },
  you2: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.accent },
  clanBadge: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  chev: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textFaint, width: 12 },
  members: { marginLeft: space.lg, borderLeftWidth: 2, borderLeftColor: colors.line, paddingLeft: space.xs, marginBottom: space.sm },
});
