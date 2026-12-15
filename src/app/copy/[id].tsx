// Copy someone's call: same coin and side, the same end date and target if still offered (else the
// closest), at the amount you pick.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AgentBadge } from '@/components/AgentBadge';
import { AssetLogo, Avatar, CallerName, DirText } from '@/components/calls';
import { OddsCard } from '@/components/odds';
import { AMOUNTS, ErrorCard, FundsCard, Outcomes, PayBox, SendFooter, SentView, useFunds } from '@/components/order';
import { Sprout } from '@/components/Sprout';
import { Badge, Card, Chip, Gap, Header, Row, Screen, T } from '@/components/ui';
import { planCopy, type Plan, type Sent } from '@/lib/copy';
import { useFeed } from '@/lib/feed';
import { day, usd, when } from '@/lib/format';
import { isMine, useMe } from '@/lib/me';
import { colors, space } from '@/theme';

export default function CopyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { calls } = useFeed();
  const me = useMe();
  const original = calls.find((c) => c.address === id);
  const [amountUsd, setAmountUsd] = useState(25);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<{ msg: string; detail?: string } | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const { have, needToken, short } = useFunds(plan);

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
    if (busy || a === amountUsd) return;
    setPlan(null);
    setPlanError(null);
    setAmountUsd(a);
  };

  if (!original) {
    return (
      <Screen header={<Header title="Copy a call" close />}>
        <View style={{ alignItems: 'center', paddingTop: space.xxl, gap: space.md }}>
          <ActivityIndicator color={colors.navy} />
          <T v="small">Finding this call…</T>
        </View>
      </Screen>
    );
  }

  if (sent) return <SentView sent={sent} />;

  return (
    <Screen
      header={<Header title="Copy this call" close />}
      footer={plan && !short ? <SendFooter plan={plan} onSent={setSent} onError={setSendError} onBusy={setBusy} /> : null}>
      <Row gap={space.sm} style={{ marginTop: space.sm }}>
        <Avatar address={original.user} size={32} />
        <View style={{ flex: 1 }}>
          <CallerName address={original.user} you={isMine(original.user, me)} />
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
            <PayBox plan={plan} />
          </Card>
          <Gap />
          <OddsCard plan={plan} />
          <Gap />
          <Outcomes plan={plan} />
          <Gap />
          <AgentBadge pubkey={plan.maker} />
          <Gap />
          {short ? <FundsCard plan={plan} have={have} needToken={needToken} otherSide="Copy a dip call instead: it only needs test USDC." /> : null}
          <ErrorCard error={sendError} />
        </>
      )}
    </Screen>
  );
}
