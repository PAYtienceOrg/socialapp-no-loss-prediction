// Make your own call on a coin, no copying: pick a side, an amount, an end date and a target from the
// market makers' live offers, then hold to send. Opened from the coin page's Dip and Rise buttons.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AgentBadge } from '@/components/AgentBadge';
import { AssetLogo, DirText } from '@/components/calls';
import { OddsCard } from '@/components/odds';
import { AMOUNTS, ErrorCard, FundsCard, Outcomes, PayBox, SendFooter, SentView, useFunds } from '@/components/order';
import { Sprout } from '@/components/Sprout';
import { Card, Chip, Gap, Header, Row, Screen, T, tap } from '@/components/ui';
import { coinName } from '@/data/coins';
import { fetchOffers, planOf, type Offers, type Sent } from '@/lib/copy';
import { spotOf, useFeed, type Dir } from '@/lib/feed';
import { money, pct, usd, when } from '@/lib/format';
import { colors, fonts, radius, space } from '@/theme';

export default function TradeScreen() {
  const params = useLocalSearchParams<{ asset: string; dir?: string }>();
  const asset = String(params.asset ?? '');
  const { health } = useFeed();
  const spot = spotOf(health, asset);
  const [dir, setDir] = useState<Dir>(params.dir === 'rise' ? 'rise' : 'dip');
  const [amountUsd, setAmountUsd] = useState(25);
  const [res, setRes] = useState<{ key: string; offers: Offers | null; error: string | null }>({ key: '', offers: null, error: null });
  const [sel, setSel] = useState<{ expiryTs: number; price: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<{ msg: string; detail?: string } | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);

  useEffect(() => {
    if (!asset || sent) return;
    let live = true;
    const key = `${asset}:${dir}:${amountUsd}`;
    fetchOffers(asset, dir, amountUsd)
      .then((o) => live && setRes({ key, offers: o, error: null }))
      .catch((e) => live && setRes({ key, offers: null, error: e instanceof Error ? e.message : String(e) }));
    return () => {
      live = false;
    };
  }, [asset, dir, amountUsd, sent]);
  // only the answer for what's picked now; anything older means "still loading"
  const fresh = res.key === `${asset}:${dir}:${amountUsd}`;
  const offers = fresh ? res.offers : null;
  const offersError = fresh ? res.error : null;

  // keep the picked date and target across amount changes when they're still offered
  const row = offers ? (offers.rows.find((r) => r.expiry_ts === sel?.expiryTs) ?? offers.rows[0]) : null;
  const cell = row ? (row.quotes.find((q) => q.fixed_price === sel?.price) ?? row.quotes[0]) : null;
  const plan = useMemo(() => (offers && row && cell ? planOf(offers, row, cell) : null), [offers, row, cell]);
  const { have, needToken, short } = useFunds(plan);

  const pickDir = (d: Dir) => {
    if (busy || d === dir) return;
    tap();
    setSel(null);
    setDir(d);
  };
  const pickAmount = (a: number) => {
    if (busy || a === amountUsd) return;
    setAmountUsd(a);
  };

  if (sent) return <SentView sent={sent} />;

  return (
    <Screen
      header={<Header title="Make a call" close />}
      footer={plan && !short ? <SendFooter plan={plan} agentKey={cell?.mm_pubkey} onSent={setSent} onError={setSendError} onBusy={setBusy} /> : null}>
      <Row gap={space.md} style={{ marginTop: space.sm }}>
        <AssetLogo asset={asset} size={40} />
        <View style={{ flex: 1 }}>
          <T v="bodyBold">{coinName(asset)}</T>
          <T v="small">
            {asset} · {spot != null ? `${usd(spot)} now` : 'price loading…'}
          </T>
        </View>
      </Row>

      {/* side */}
      <View style={styles.sides}>
        <Side dir="dip" on={dir === 'dip'} onPress={() => pickDir('dip')} />
        <Side dir="rise" on={dir === 'rise'} onPress={() => pickDir('rise')} />
      </View>

      <T v="label" style={styles.label}>
        How much
      </T>
      <Row gap={space.sm}>
        {AMOUNTS.map((a) => (
          <Chip key={a} label={dir === 'dip' ? `$${a}` : `$${a} of ${asset}`} selected={amountUsd === a} onPress={() => pickAmount(a)} />
        ))}
      </Row>

      {offersError ? (
        <Card color={colors.warnSoft} style={{ marginTop: space.lg }}>
          <Row gap={space.md}>
            <Sprout size={64} mood="worried" prop="sweat" />
            <T v="bodyBold" style={{ flex: 1 }}>
              {offersError}
            </T>
          </Row>
        </Card>
      ) : !offers || !row || !cell || !plan ? (
        <View style={{ alignItems: 'center', paddingVertical: space.xl, gap: space.sm }}>
          <ActivityIndicator color={colors.text} />
          <T v="small">Asking market makers for today’s offers…</T>
        </View>
      ) : (
        <>
          <T v="label" style={styles.label}>
            Ends
          </T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {offers.rows.map((r) => (
              <Chip
                key={r.expiry_ts}
                label={`${new Date(r.expiry_ts * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${Math.max(1, Math.round(r.days))}d`}
                selected={r.expiry_ts === row.expiry_ts}
                onPress={() => !busy && setSel({ expiryTs: r.expiry_ts, price: cell.fixed_price })}
              />
            ))}
          </ScrollView>

          <T v="label" style={styles.label}>
            Your price
          </T>
          <View style={{ gap: space.sm }}>
            {row.quotes.map((q) => {
              const on = q.fixed_price === cell.fixed_price;
              const move = spot ? (q.fixed_price - spot) / spot : null;
              const reward = Number(q.yield_amount) / 1e6;
              return (
                <Pressable
                  key={q.fixed_price}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    if (busy) return;
                    tap();
                    setSel({ expiryTs: row.expiry_ts, price: q.fixed_price });
                  }}
                  style={[styles.target, on && { borderColor: dir === 'dip' ? colors.dip : colors.rise, backgroundColor: dir === 'dip' ? colors.dipSoft : colors.riseSoft }]}>
                  <View style={[styles.radio, on && { borderColor: dir === 'dip' ? colors.dip : colors.rise }]}>{on ? <View style={[styles.radioDot, { backgroundColor: dir === 'dip' ? colors.dip : colors.rise }]} /> : null}</View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.targetText}>
                      <Text style={{ color: dir === 'dip' ? colors.dip : colors.rise }}>{dir === 'dip' ? '⬇ dips to' : '⬆ rises to'}</Text> {usd(q.fixed_price)}
                    </Text>
                    {move != null ? (
                      <Text style={styles.targetSub}>
                        {move < 0 ? '−' : '+'}
                        {pct(Math.abs(move) * 100)} from now
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.targetReward}>+{money(reward)}</Text>
                    <Text style={styles.targetSub}>{pct(q.yield_pct)} upfront</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <T v="tiny" style={{ marginTop: space.sm }}>
            Closer to today’s price pays more, and is more likely to hit.
          </T>

          <Gap h={space.lg} />
          <Card>
            <T v="label">Your call</T>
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
          <AgentBadge pubkey={cell.mm_pubkey} />
          <Gap />
          {short ? <FundsCard plan={plan} have={have} needToken={needToken} otherSide="Make a dip call instead: it only needs test USDC." /> : null}
          <ErrorCard error={sendError} />
        </>
      )}
    </Screen>
  );
}

function Side({ dir, on, onPress }: { dir: Dir; on: boolean; onPress: () => void }) {
  const color = dir === 'dip' ? colors.dip : colors.rise;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.side, on ? { backgroundColor: color } : { backgroundColor: colors.surface2 }]}>
      <Text style={[styles.sideTitle, { color: on ? colors.onLight : color }]}>{dir === 'dip' ? '⬇ Dip' : '⬆ Rise'}</Text>
      <Text style={[styles.sideSub, { color: on ? colors.onLight : colors.textDim }]}>{dir === 'dip' ? 'Get paid to buy lower' : 'Get paid to sell higher'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sides: { flexDirection: 'row', gap: space.sm, marginTop: space.lg },
  side: { flex: 1, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' },
  sideTitle: { fontFamily: fonts.bodyBold, fontSize: 17 },
  sideSub: { fontFamily: fonts.body, fontSize: 12, marginTop: 1 },
  label: { marginTop: space.lg, marginBottom: space.sm },
  target: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, paddingHorizontal: space.md, paddingVertical: 10 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.textFaint, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 8, height: 8, borderRadius: 4 },
  targetText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  targetSub: { fontFamily: fonts.body, fontSize: 12, color: colors.textDim, marginTop: 1 },
  targetReward: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.reward, fontVariant: ['tabular-nums'] },
});
