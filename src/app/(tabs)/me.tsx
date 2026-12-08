import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Avatar, CallCard, CallerName, useNow } from '@/components/calls';
import { Button, Card, Divider, Gap, Row, Screen, SproutSays, T } from '@/components/ui';
import { useFeed } from '@/lib/feed';
import { money, qty, short, usd } from '@/lib/format';
import { claimTestMoney, ensureWallet, faucetWait, refreshBalances, useMe } from '@/lib/me';
import { explorerAddr } from '@/live/config';
import { colors, fonts, space } from '@/theme';

export default function MeScreen() {
  const { address, balances, loaded } = useMe();
  const { calls, health, finals } = useFeed();
  const now = useNow(15_000);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const mine = useMemo(() => calls.filter((c) => c.user === address).sort((a, b) => (b.calledAt ?? 0) - (a.calledAt ?? 0)), [calls, address]);
  const earned = mine.reduce((s, c) => s + c.reward, 0);
  const usdc = health?.usdc_mint && balances ? (balances.byMint[health.usdc_mint] ?? 0) : 0;
  const coins = useMemo(() => {
    if (!balances) return [];
    return (health?.assets ?? [])
      .filter((a) => a.mint && (balances.byMint[a.mint] ?? 0) > 0)
      .map((a) => ({ asset: a.asset, amount: balances.byMint[a.mint as string] }));
  }, [balances, health]);
  const wait = faucetWait('USDC');

  const claim = async () => {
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
  };

  if (loaded && !address) {
    return (
      <Screen tabs>
        <Text style={styles.title}>Me</Text>
        <SproutSays mood="happy" pose="wave" size={90}>
          Make a test wallet on this device to start calling. It’s Solana devnet, so it’s all test money.
        </SproutSays>
        <Gap />
        <Button
          title="Make my test wallet"
          kind="sun"
          loading={busy}
          onPress={async () => {
            setBusy(true);
            try {
              await ensureWallet();
            } finally {
              setBusy(false);
            }
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen tabs>
      <Text style={styles.title}>Me</Text>
      <Card>
        <Row gap={space.md}>
          {address ? <Avatar address={address} size={56} /> : null}
          <View style={{ flex: 1 }}>
            {address ? <CallerName address={address} v="h3" /> : <T v="h3">…</T>}
            <T v="tiny" onPress={() => address && void Linking.openURL(explorerAddr(address))}>
              {address ? `${short(address)} · devnet ↗` : ''}
            </T>
          </View>
        </Row>
        <Divider />
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="small">Test USDC</T>
          <Text style={styles.bal}>{usd(usdc)}</Text>
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
          <T v="small">SOL</T>
          <Text style={styles.bal}>{qty(balances?.sol ?? 0)}</Text>
        </Row>
        {coins.map((c) => (
          <Row key={c.asset} style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <T v="small">{c.asset}</T>
            <Text style={styles.bal}>{qty(c.amount)}</Text>
          </Row>
        ))}
        <Gap />
        <Button
          small
          kind="sun"
          title={busy ? 'Getting test money… (up to 30 s)' : wait > 0 ? `More test USDC in ${Math.ceil(wait / 60_000)} min` : 'Get 1,000 test USDC'}
          loading={busy}
          disabled={busy || wait > 0}
          onPress={claim}
        />
        {msg ? (
          <T v="small" style={{ marginTop: space.sm }}>
            {msg}
          </T>
        ) : null}
        <T v="tiny" style={{ marginTop: space.sm }} onPress={() => void refreshBalances()}>
          Devnet only. This wallet lives on this device. Tap to refresh balances.
        </T>
      </Card>

      <Row style={{ justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.md }}>
        <T v="h2">My calls</T>
        <T v="smallBold" color={colors.reward}>
          {money(earned)} paid to me
        </T>
      </Row>
      {mine.length ? (
        mine.map((c) => <CallCard key={c.address} c={c} health={health} finals={finals} now={now} me={address} showCopy={false} />)
      ) : (
        <Card>
          <SproutSays mood="thinking" size={64}>
            No calls yet. Copy one from the feed: it takes one hold.
          </SproutSays>
          <Gap h={space.sm} />
          <Button small title="Browse calls" onPress={() => router.navigate('/')} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 30, color: colors.navy, marginTop: space.md, marginBottom: space.md },
  bal: { fontFamily: fonts.display, fontSize: 18, color: colors.navy },
});
