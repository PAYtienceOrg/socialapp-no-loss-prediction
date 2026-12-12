// Home: your test balance, the biggest payouts right now, and the coins people are calling.
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AssetRow, Avatar, TopCallCard, useNow } from '@/components/calls';
import { Sprout } from '@/components/Sprout';
import { Button, Chip, Empty, Screen, SectionHead, T, TopBar } from '@/components/ui';
import { COIN_GROUPS, inGroup, type CoinGroup } from '@/data/coins';
import { crowd, refreshFeed, spotOf, useFeed } from '@/lib/feed';
import { money } from '@/lib/format';
import { claimTestMoney, faucetWait, isMine, useMe } from '@/lib/me';
import { colors, fonts, radius, space } from '@/theme';

export default function HomeScreen() {
  const { status, error, health, calls } = useFeed();
  const me = useMe();
  const { address, balances } = me;
  const now = useNow(15_000);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [group, setGroup] = useState<CoinGroup>('all');

  const usdc = health?.usdc_mint && balances ? (balances.byMint[health.usdc_mint] ?? 0) : 0;
  const [whole, cents] = usdc.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split('.');
  const myPaid = useMemo(() => calls.filter((c) => isMine(c.user, me)).reduce((s, c) => s + c.reward, 0), [calls, me]);
  const live = useMemo(() => calls.filter((c) => c.endsAt > now), [calls, now]);
  const top = useMemo(() => [...live].sort((a, b) => b.reward - a.reward).slice(0, 8), [live]);
  const coins = useMemo(() => {
    const byAsset = new Map(crowd(calls, now).map((c) => [c.asset, c]));
    const listed = (health?.assets ?? []).map((a) => a.asset);
    const names = [...new Set([...byAsset.keys(), ...listed])];
    return names
      .filter((asset) => inGroup(group, asset, health?.assets?.find((a) => a.asset === asset)))
      .map((asset) => ({ asset, spot: spotOf(health, asset), dip: byAsset.get(asset)?.dip ?? 0, rise: byAsset.get(asset)?.rise ?? 0 }))
      .sort((a, b) => b.dip + b.rise - (a.dip + a.rise));
  }, [calls, health, now, group]);
  const callers = useMemo(() => new Set(calls.map((c) => c.user)).size, [calls]);
  const paidAll = useMemo(() => calls.reduce((s, c) => s + c.reward, 0), [calls]);
  const wait = faucetWait('USDC');

  const claim = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await claimTestMoney('USDC');
      setMsg('1,000 test USDC is on its way. Copy a call from the feed!');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen tabs>
      <TopBar
        title="Called It"
        logo
        right={
          address ? (
            <Pressable accessibilityRole="link" accessibilityLabel="Your profile" onPress={() => router.navigate('/profile' as Href)}>
              <Avatar address={address} size={32} />
            </Pressable>
          ) : null
        }
      />

      {/* balance, like FOMO's portfolio header */}
      <View style={styles.balanceRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.balanceLabel}>Your test balance</Text>
          <Text style={styles.balance} numberOfLines={1} adjustsFontSizeToFit>
            ${whole}
            <Text style={styles.cents}>.{cents}</Text>
          </Text>
          <Text style={styles.paidLine}>{address ? `+${money(myPaid)} paid to you upfront` : 'No wallet yet: it’s made when you get test money'}</Text>
        </View>
        <Button
          small
          title={busy ? 'Sending…' : 'Deposit'}
          loading={busy}
          disabled={busy}
          onPress={() => (wait > 0 ? setMsg(`Test USDC is once an hour. More in ${Math.ceil(wait / 60_000)} min.`) : void claim())}
        />
      </View>
      {msg ? (
        <T v="small" style={{ marginTop: space.sm }}>
          {msg}
        </T>
      ) : null}

      {/* the pitch, with the mascot */}
      <View style={styles.pitch}>
        <Sprout size={64} mood="excited" pose="hold" prop="coin" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.pitchTitle}>Get paid to call it.</Text>
          <T v="small">Call where a price goes. A market maker pays you the moment you call. No liquidations, ever.</T>
        </View>
      </View>

      {status === 'loading' ? (
        <View style={{ alignItems: 'center', paddingVertical: space.xxl, gap: space.sm }}>
          <ActivityIndicator color={colors.text} />
          <T v="small">Reading calls from Solana and Base…</T>
        </View>
      ) : status === 'error' && !calls.length ? (
        <Empty title={error ?? 'Can’t reach Solana right now.'} mood="worried" prop="sweat" action="Try again" onAction={() => void refreshFeed()} />
      ) : (
        <>
          <SectionHead icon="💰" title="Biggest payouts right now" action="Feed" onAction={() => router.navigate('/feed' as Href)} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingRight: space.lg }} style={{ marginHorizontal: -space.lg, paddingLeft: space.lg }}>
            {top.map((c) => (
              <TopCallCard key={c.address} c={c} />
            ))}
          </ScrollView>

          <SectionHead title="Coins people are calling" action="Search" onAction={() => router.navigate('/search' as Href)} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingBottom: space.sm }}>
            {COIN_GROUPS.map((g) => (
              <Chip key={g.key} label={g.label} selected={group === g.key} onPress={() => setGroup(g.key)} />
            ))}
          </ScrollView>
          <View>
            {!coins.length ? <T v="small" style={{ paddingVertical: space.lg }} center>No coins in this group yet.</T> : null}
            {coins.map((c) => (
              <AssetRow key={c.asset} asset={c.asset} spot={c.spot} dip={c.dip} rise={c.rise} onPress={() => router.push(`/coin/${encodeURIComponent(c.asset)}` as Href)} />
            ))}
          </View>

          <T v="tiny" center style={{ marginTop: space.lg }}>
            {money(paidAll)} paid upfront · {live.length} live calls · {callers} callers · on Solana devnet and Base Sepolia
          </T>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
  balanceLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.textDim },
  balance: { fontFamily: fonts.bodyBold, fontSize: 40, lineHeight: 48, color: colors.text, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  cents: { color: colors.textFaint },
  paidLine: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.reward },
  pitch: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.lg, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, paddingVertical: space.sm, paddingHorizontal: space.md },
  pitchTitle: { fontFamily: fonts.display, fontSize: 18, color: colors.text },
});
