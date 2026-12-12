// The parts the copy screen and the order screen share: the plan card, the two outcomes, the
// "you need test money" card, the hold-to-send footer, and the paid-upfront screen after.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';

import { Coin } from '@/components/Art';
import { AssetLogo, DirText } from '@/components/calls';
import { Confetti } from '@/components/Confetti';
import { HoldButton } from '@/components/HoldButton';
import { Sprout } from '@/components/Sprout';
import { Button, Card, Gap, Header, Row, Screen, T } from '@/components/ui';
import { useAgentGate } from '@/lib/agent';
import { CopyError, sendCopy, type Plan, type Sent, type Step } from '@/lib/copy';
import { useFeed, type Chain } from '@/lib/feed';
import { addrUrl, EXPLORER_NAME, NETWORK_NAME, txUrl } from '@/lib/links';
import { day, money, pct, qty, usd, when } from '@/lib/format';
import { baseFaucetToken, claimTestMoney, faucetWait, useMe } from '@/lib/me';
import { postOnX, shareCall } from '@/lib/share';
import { DEPLOY } from '@/live/base';
import { colors, fonts, radius, space } from '@/theme';

export const AMOUNTS = [25, 50, 100];

const STEP_TEXT: Record<Step, string> = {
  quote: 'Getting your offer…',
  verify: 'Checking the market maker on Concordium…',
  sign: 'Signing on this device…',
  cosign: 'Market maker co-signing…',
  approve: 'Approving on Base…',
  open: 'Locking it in on Base…',
  confirm: 'Landing on Solana…',
};
const stepText = (step: Step, chain: Chain) => (step === 'confirm' && chain === 'base' ? 'Landing on Base…' : STEP_TEXT[step]);

/** Base calls are sent from this device's Base wallet, so it needs a little test ETH for gas. */
const MIN_GAS_ETH = 0.00002;

export const lockText = (plan: Plan) => (plan.dir === 'dip' ? `${usd(plan.amount)} USDC` : `${qty(plan.amount)} ${plan.asset}`);

/** What this device's wallet holds of what the plan locks, and whether that's enough. */
export function useFunds(plan: Plan | null) {
  const { health } = useFeed();
  const { balances, eth } = useMe();
  const base = plan?.chain === 'base';
  const usdcMint = base ? DEPLOY.usdc : health?.usdc_mint;
  const have = useMemo(() => {
    if (!plan || !balances) return null;
    if (plan.dir === 'dip') return usdcMint ? (balances.byMint[usdcMint] ?? 0) : 0;
    if (plan.asset === 'SOL') return Math.max(0, balances.sol - 0.01);
    return plan.assetMint ? (balances.byMint[plan.assetMint] ?? 0) : 0;
  }, [plan, balances, usdcMint]);
  // one Base claim brings test USDC, the stock and gas together
  const needToken = plan ? (base ? baseFaucetToken(plan.asset) : plan.dir === 'dip' ? 'USDC' : plan.asset) : 'USDC';
  const noGas = base && eth < MIN_GAS_ETH;
  const short = plan != null && (have == null || have < plan.amount || noGas);
  return { have, needToken, short, noGas };
}

/** The big "You get paid $X now" box. */
export function PayBox({ plan }: { plan: Plan }) {
  return (
    <View style={styles.payBox}>
      <Coin size={30} />
      <View style={{ flex: 1 }}>
        <Text style={styles.payBig}>You get paid {money(plan.reward)} now</Text>
        <T v="tiny">
          {pct(plan.rewardPct)} of the {lockText(plan)} you lock · the firm offer can differ a little
        </T>
      </View>
    </View>
  );
}

export function Outcomes({ plan }: { plan: Plan }) {
  return (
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
        <T v="bodyBold">If it misses:</T> your {lockText(plan)} comes back.
      </T>
      <Gap h={space.sm} />
      <T v="bodyBold" color={colors.reward}>
        Either way, the {money(plan.reward)} is yours. Nothing can be liquidated.
      </T>
    </Card>
  );
}

/** Shown when the wallet is short of what the plan locks: a faucet button, or why there's none. */
export function FundsCard({ plan, have, needToken, otherSide }: { plan: Plan; have: number | null; needToken: string; otherSide: string }) {
  const [claiming, setClaiming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (needToken === 'SOL') {
    return (
      <Card color={colors.blueSoft}>
        <T v="bodyBold">
          This rise call locks {lockText(plan)}, and this wallet has {have == null ? '…' : `${qty(have)} SOL`}.
        </T>
        <T v="small" style={{ marginTop: 4 }}>
          Devnet SOL can’t be handed out here. {otherSide}
        </T>
      </Card>
    );
  }
  if (plan.chain === 'base') {
    const enough = have != null && have >= plan.amount;
    return (
      <Card color={colors.blueSoft}>
        <T v="bodyBold">
          {enough
            ? 'Your Base wallet needs a little test ETH for gas.'
            : `You need ${lockText(plan)} of test money on Base. You have ${have == null ? '…' : plan.dir === 'dip' ? usd(have) : `${qty(have)} ${plan.asset}`}.`}
        </T>
        <T v="small" style={{ marginTop: 4 }}>
          One tap brings 10,000 test USDC, about $1,000 of {plan.asset} and test ETH for gas, on Base Sepolia.
        </T>
        <Gap h={space.sm} />
        <Button
          small
          kind="sun"
          title={claiming ? 'Getting test money… (up to a minute)' : 'Get test money on Base'}
          loading={claiming}
          disabled={claiming || faucetWait(needToken) > 0}
          onPress={async () => {
            setClaiming(true);
            setMsg(null);
            try {
              await claimTestMoney(needToken);
            } catch (e) {
              setMsg(e instanceof Error ? e.message : String(e));
            } finally {
              setClaiming(false);
            }
          }}
        />
        {faucetWait(needToken) > 0 ? <T v="tiny">Test money is once an hour per coin. Try a smaller amount.</T> : null}
        {msg ? <T v="small">{msg}</T> : null}
      </Card>
    );
  }
  return (
    <Card color={colors.blueSoft}>
      <T v="bodyBold">
        You need {lockText(plan)} of test money. You have {have == null ? '…' : needToken === 'USDC' ? usd(have) : `${qty(have)} ${needToken}`}.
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
          setMsg(null);
          try {
            await claimTestMoney(needToken);
          } catch (e) {
            setMsg(e instanceof Error ? e.message : String(e));
          } finally {
            setClaiming(false);
          }
        }}
      />
      {faucetWait(needToken) > 0 ? <T v="tiny">Test money is once an hour per coin. Try a smaller amount.</T> : null}
      {msg ? <T v="small">{msg}</T> : null}
    </Card>
  );
}

/** The footer: progress while sending, and the hold button. */
export function SendFooter({
  plan,
  agentKey,
  onSent,
  onError,
  onBusy,
}: {
  plan: Plan;
  /** The market maker that will co-sign; omitted means the plan's, else the desk's. */
  agentKey?: string | null;
  onSent: (s: Sent) => void;
  onError: (e: { msg: string; detail?: string } | null) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const gate = useAgentGate(agentKey ?? plan.maker);
  const [step, setStepRaw] = useState<Step | null>(null);
  const setStep = (s: Step | null) => {
    setStepRaw(s);
    onBusy?.(s !== null);
  };
  const [attempt, setAttempt] = useState(0);
  const busy = step !== null;
  return (
    <View style={{ gap: space.sm }}>
      {busy ? (
        <Row gap={space.sm} style={{ justifyContent: 'center' }}>
          <ActivityIndicator color={colors.navy} />
          <T v="bodyBold">{stepText(step, plan.chain)}</T>
        </Row>
      ) : null}
      <HoldButton
        key={attempt}
        label={gate.allowed || busy ? `Hold to call it · get ${money(plan.reward)}` : gate.checking ? 'Checking the market maker…' : 'Market maker not verified'}
        hint={gate.allowed || busy ? `Signs on this device · ${NETWORK_NAME[plan.chain]} test money` : gate.checking ? 'Concordium Agent Registry' : 'Called It only sends calls a verified market maker co-signs'}
        disabled={busy || !gate.allowed}
        fill={colors.reward}
        onConfirm={async () => {
          onError(null);
          try {
            onSent(await sendCopy(plan, setStep));
          } catch (e) {
            onError({ msg: e instanceof Error ? e.message : String(e), detail: e instanceof CopyError && e.detail !== e.message ? e.detail : undefined });
            setAttempt((n) => n + 1);
          } finally {
            setStep(null);
          }
        }}
      />
    </View>
  );
}

export function ErrorCard({ error }: { error: { msg: string; detail?: string } | null }) {
  if (!error) return null;
  return (
    <Card color={colors.warnSoft} style={{ marginTop: space.md }}>
      <T v="bodyBold">{error.msg}</T>
      {error.detail ? <T v="tiny">Details: {error.detail}</T> : null}
    </Card>
  );
}

/** After it lands: paid upfront, confetti, share. */
export function SentView({ sent }: { sent: Sent }) {
  const [shareMsg, setShareMsg] = useState<string | null>(null);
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
          onPress={() => void Linking.openURL(sent.signature ? txUrl(sent.call.chain, sent.signature) : addrUrl(sent.call.chain, sent.address))}
          accessibilityRole="link">
          View on {EXPLORER_NAME[sent.call.chain]} ↗
        </T>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  paid: { fontFamily: fonts.display, fontSize: 44, color: colors.reward },
  payBox: { marginTop: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.rewardSoft, borderRadius: radius.md, borderWidth: 2, borderColor: colors.reward, padding: space.md },
  payBig: { fontFamily: fonts.display, fontSize: 20, color: colors.reward },
});
