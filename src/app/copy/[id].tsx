import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';

import { Coin } from '@/components/Art';
import { AssetLogo, Avatar, CallerName, DirText } from '@/components/calls';
import { Confetti } from '@/components/Confetti';
import { HoldButton } from '@/components/HoldButton';
import { Sprout } from '@/components/Sprout';
import { Badge, Button, Card, Chip, Gap, Header, Row, Screen, T } from '@/components/ui';
import { CopyError, planCopy, sendCopy, type Plan, type Sent, type Step } from '@/lib/copy';
import { useFeed } from '@/lib/feed';
import { day, money, pct, qty, usd, when } from '@/lib/format';
import { claimTestMoney, faucetWait, useMe } from '@/lib/me';
import { postOnX, shareCall } from '@/lib/share';
import { explorerTx, explorerAddr } from '@/live/config';
import { colors, fonts, radius, space } from '@/theme';

const AMOUNTS = [25, 50, 100];
const STEP_TEXT: Record<Step, string> = {
  quote: 'Getting your offer…',
  sign: 'Signing on this device…',
  cosign: 'Market maker co-signing…',
  confirm: 'Landing on Solana…',
};

export default function CopyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { calls, health } = useFeed();
  const { address, balances } = useMe();
  const original = calls.find((c) => c.address === id);
  const [amountUsd, setAmountUsd] = useState(25);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [sendError, setSendError] = useState<{ msg: string; detail?: string } | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [claimMsg, setClaimMsg] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // plan against the live board whenever the amount changes (primitives only: the feed rebuilds call objects)
  const oAsset = original?.asset;
  const oDir = original?.dir;
  const oTarget = original?.target;
  const oExpiry = original?.expiryTs;
  useEffect(() => {
    if (!oAsset || !oDir || oTarget == null || oExpiry == null || sent) return;
    let live = true;
    planCopy({ asset: oAsset, dir: oDir, target: oTarget, expiryTs: oExpiry }, amountUsd)
      .then((p) => {
        if (!live) return;
        setPlan(p);
        setPlanError(null);
      })
      .catch((e) => live && setPlanError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [oAsset, oDir, oTarget, oExpiry, amountUsd, sent]);

  const pickAmount = (a: number) => {
    if (step || a === amountUsd) return;
    setPlan(null);
    setPlanError(null);
    setAmountUsd(a);
  };

  // what this device's wallet holds of what the call locks
  const usdcMint = health?.usdc_mint;
  const have = useMemo(() => {
    if (!plan || !balances) return null;
    if (plan.dir === 'dip') return usdcMint ? (balances.byMint[usdcMint] ?? 0) : 0;
    if (plan.asset === 'SOL') return Math.max(0, balances.sol - 0.01);
    return plan.assetMint ? (balances.byMint[plan.assetMint] ?? 0) : 0;
  }, [plan, balances, usdcMint]);
  const needToken = plan ? (plan.dir === 'dip' ? 'USDC' : plan.asset) : 'USDC';
  const short = plan != null && (have == null || have < plan.amount);

  if (!original) {
    return (
      <Screen header={<Header title="Copy a call" close />}>
        <View style={{ alignItems: 'center', paddingTop: space.xxl, gap: space.md }}>
          <ActivityIndicator color={colors.navy} />
          <T v="small">Finding this call on Solana…</T>
        </View>
      </Screen>
    );
  }

  if (sent) {
    return (
      <Screen header={<Header title="You called it" close />} floor>
        <Confetti />
        <View style={{ alignItems: 'center', gap: space.md, paddingTop: space.lg }}>
          <Sprout size={150} pose="cheer" mood="excited" prop="coin" />
          <Row gap={space.sm}>
            <Coin size={34} />
            <Text style={styles.paid}>+{money(sent.reward)}</Text>
          </Row>
          <T v="h2" center>
            Paid upfront. It’s yours either way.
          </T>
          <Card style={{ alignSelf: 'stretch' }}>
            <Row gap={space.md}>
              <AssetLogo asset={sent.call.asset} size={40} />
              <View style={{ flex: 1 }}>
                <DirText c={sent.call} />
                <T v="small">by {when(sent.call.endsAt)}</T>
              </View>
            </Row>
          </Card>
          <Button
            title="Share my call"
            icon="share"
            kind="sun"
            style={{ alignSelf: 'stretch' }}
            onPress={async () => {
              const r = await shareCall(sent.call, true);
              setShareMsg(r === 'copied' ? 'Link copied. Paste it anywhere.' : r === 'failed' ? 'Couldn’t share from here.' : null);
            }}
          />
          {shareMsg ? <T v="small">{shareMsg}</T> : null}
          <Button title="Post on X" kind="secondary" style={{ alignSelf: 'stretch' }} onPress={() => postOnX(sent.call, true)} />
          <Button title="See it in the feed" kind="ghost" onPress={() => router.replace(`/c/${sent.address}`)} />
          <T
            v="smallBold"
            color={colors.blue}
            onPress={() => void Linking.openURL(sent.signature ? explorerTx(sent.signature) : explorerAddr(sent.address))}
            accessibilityRole="link">
            View on Solana Explorer ↗
          </T>
        </View>
      </Screen>
    );
  }

  const busy = step !== null;
  const lockText = plan ? (plan.dir === 'dip' ? `${usd(plan.amount)} USDC` : `${qty(plan.amount)} ${plan.asset}`) : '';

  return (
    <Screen
      header={<Header title="Copy this call" close />}
      footer={
        plan && !short ? (
          <View style={{ gap: space.sm }}>
            {busy ? (
              <Row gap={space.sm} style={{ justifyContent: 'center' }}>
                <ActivityIndicator color={colors.navy} />
                <T v="bodyBold">{STEP_TEXT[step]}</T>
              </Row>
            ) : null}
            <HoldButton
              key={attempt}
              label={`Hold to call it · get ${money(plan.reward)}`}
              hint="Signs on this device · devnet test money"
              disabled={busy}
              fill={colors.reward}
              onConfirm={async () => {
                setSendError(null);
                try {
                  const r = await sendCopy(plan, setStep);
                  setSent(r);
                } catch (e) {
                  setSendError({ msg: e instanceof Error ? e.message : String(e), detail: e instanceof CopyError && e.detail !== e.message ? e.detail : undefined });
                  setAttempt((n) => n + 1);
                } finally {
                  setStep(null);
                }
              }}
            />
          </View>
        ) : null
      }>
      <Row gap={space.sm} style={{ marginTop: space.sm }}>
        <Avatar address={original.user} size={32} />
        <View style={{ flex: 1 }}>
          <CallerName address={original.user} you={original.user === address} />
          <T v="tiny">
            called {original.dir === 'dip' ? '⬇' : '⬆'} {original.asset} at {usd(original.target)} by {day(original.endsAt)}
          </T>
        </View>
      </Row>

      <T v="label" style={{ marginTop: space.xl, marginBottom: space.sm }}>
        How much
      </T>
      <Row gap={space.sm}>
        {AMOUNTS.map((a) => (
          <Chip key={a} label={`$${a}`} selected={amountUsd === a} onPress={() => pickAmount(a)} />
        ))}
      </Row>

      <Gap h={space.lg} />
      {planError ? (
        <Card color={colors.warnSoft}>
          <Row gap={space.md}>
            <Sprout size={64} mood="worried" prop="sweat" />
            <T v="bodyBold" style={{ flex: 1 }}>
              {planError}
            </T>
          </Row>
        </Card>
      ) : !plan ? (
        <Card>
          <Row gap={space.md}>
            <Sprout size={64} mood="thinking" />
            <T v="body">Asking market makers for today’s offer…</T>
          </Row>
        </Card>
      ) : (
        <>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="label">Your call</T>
              {plan.sameDate && plan.sameTarget ? (
                <Badge label="✓ Same call" color={colors.keepSoft} />
              ) : (
                <Badge label="Closest call open now" color={colors.warnSoft} />
              )}
            </Row>
            <Row gap={space.md} style={{ marginTop: space.sm }}>
              <AssetLogo asset={plan.asset} size={44} />
              <View style={{ flex: 1 }}>
                <DirText c={plan} size="h2" />
                <T v="small">by {when(plan.endsAt)}</T>
              </View>
            </Row>
            <View style={styles.payBox}>
              <Coin size={30} />
              <View style={{ flex: 1 }}>
                <Text style={styles.payBig}>You get paid {money(plan.reward)} now</Text>
                <T v="tiny">
                  {pct(plan.rewardPct)} of the {lockText} you lock · the firm offer can differ a little
                </T>
              </View>
            </View>
          </Card>

          <Gap />
          <Card flat color={colors.cream}>
            <T v="label" style={{ marginBottom: space.sm }}>
              On {day(plan.endsAt)}, one of two things happens
            </T>
            <T v="body">
              <T v="bodyBold" color={plan.dir === 'dip' ? colors.dip : colors.rise}>
                If it hits
              </T>{' '}
              ({plan.asset} at or {plan.dir === 'dip' ? 'below' : 'above'} {usd(plan.target)}):{' '}
              {plan.dir === 'dip'
                ? `you buy ${qty(plan.amount / plan.target)} ${plan.asset} at ${usd(plan.target)}, even if it keeps falling.`
                : `you sell your ${qty(plan.amount)} ${plan.asset} at ${usd(plan.target)}, even if it keeps rising.`}
            </T>
            <Gap h={space.sm} />
            <T v="body">
              <T v="bodyBold">If it misses:</T> your {lockText} comes back.
            </T>
            <Gap h={space.sm} />
            <T v="bodyBold" color={colors.reward}>
              Either way, the {money(plan.reward)} is yours. Nothing can be liquidated.
            </T>
          </Card>

          <Gap />
          {short && needToken === 'SOL' ? (
            <Card color={colors.blueSoft}>
              <T v="bodyBold">This rise call locks {lockText}, and this wallet has {have == null ? '…' : `${qty(have)} SOL`}.</T>
              <T v="small" style={{ marginTop: 4 }}>
                Devnet SOL can’t be handed out here. Copy a dip call instead: it only needs test USDC.
              </T>
            </Card>
          ) : null}
          {short && needToken !== 'SOL' ? (
            <Card color={colors.blueSoft}>
              <T v="bodyBold">
                You need {lockText} of test money. You have {have == null ? '…' : needToken === 'USDC' ? usd(have) : `${qty(have)} ${needToken}`}.
              </T>
              <Gap h={space.sm} />
              <Button
                small
                kind="sun"
                title={claiming ? 'Getting test money… (up to 30 s)' : needToken === 'USDC' ? 'Get 1,000 test USDC' : `Get test ${needToken}`}
                loading={claiming}
                disabled={claiming || faucetWait(needToken) > 0}
                onPress={async () => {
                  setClaiming(true);
                  setClaimMsg(null);
                  try {
                    await claimTestMoney(needToken);
                  } catch (e) {
                    setClaimMsg(e instanceof Error ? e.message : String(e));
                  } finally {
                    setClaiming(false);
                  }
                }}
              />
              {faucetWait(needToken) > 0 ? <T v="tiny">Test money is once an hour per coin. Try a smaller amount.</T> : null}
              {claimMsg ? <T v="small">{claimMsg}</T> : null}
            </Card>
          ) : null}
          {sendError ? (
            <Card color={colors.warnSoft} style={{ marginTop: space.md }}>
              <T v="bodyBold">{sendError.msg}</T>
              {sendError.detail ? <T v="tiny">Details: {sendError.detail}</T> : null}
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  paid: { fontFamily: fonts.display, fontSize: 44, color: colors.reward },
  payBox: { marginTop: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.rewardSoft, borderRadius: radius.md, borderWidth: 2, borderColor: colors.reward, padding: space.md },
  payBig: { fontFamily: fonts.display, fontSize: 20, color: colors.reward },
});
