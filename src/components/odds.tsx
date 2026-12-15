// CoinGecko-powered checks shown before you send a call: how often the price has made the move your
// call needs, over the same number of days, plus today's market numbers. Everything here is best
// effort: when CoinGecko is busy or the coin has no market, it says so and never blocks sending.
import { Linking, StyleSheet, Text, View } from 'react-native';

import { useNow } from '@/components/calls';
import { Card, Row, T } from '@/components/ui';
import { spotOf, useFeed } from '@/lib/feed';
import { pct, usd } from '@/lib/format';
import { hasChart, oddsFrom, useHistory, useMarket, type Market } from '@/lib/history';
import { colors, fonts, space } from '@/theme';

const COINGECKO_URL = 'https://www.coingecko.com?utm_source=calledit&utm_medium=referral';

/** "Price data by CoinGecko", linked, as CoinGecko's attribution guide asks, next to its data. */
export function CoinGeckoCredit({ style }: { style?: object }) {
  return (
    <Text style={[styles.credit, style]}>
      Price data by{' '}
      <Text style={styles.creditLink} accessibilityRole="link" onPress={() => void Linking.openURL(COINGECKO_URL)}>
        CoinGecko
      </Text>
    </Text>
  );
}

const signed = (n: number) => `${n >= 0 ? '+' : '−'}${pct(Math.abs(n))}`;

/** Big numbers, short: $1.2T, $34.5B, $812M. */
export function bigUsd(n: number): string {
  const units: [number, string][] = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [v, s] of units) if (n >= v) return `$${(n / v).toFixed(n / v >= 100 ? 0 : 1)}${s}`;
  return usd(n);
}

type PlanLike = { asset: string; dir: 'dip' | 'rise'; target: number; endsAt: number };

/** "Has this happened before?" for the call on screen. */
export function OddsCard({ plan }: { plan: PlanLike }) {
  const { health } = useFeed();
  const now = useNow(60_000);
  const horizon = plan.endsAt - now;
  const days = Math.max(1, Math.round(horizon / 86_400_000));
  const lookback = days <= 20 ? 90 : 365; // hourly points for short calls, daily for long ones
  const hist = useHistory(plan.asset, lookback);
  const market = useMarket(plan.asset);
  if (!hasChart(plan.asset)) return null;

  const points = hist.status === 'ok' ? hist.points : null;
  const spot = spotOf(health, plan.asset) ?? market?.price ?? (points ? points[points.length - 1].p : null);
  const need = spot ? plan.target / spot : null;
  const odds = points && need ? oddsFrom(points, horizon, need, plan.dir) : null;
  const move = need ? Math.abs(need - 1) * 100 : null;
  const share = odds ? odds.hits / odds.total : null;
  const color = plan.dir === 'dip' ? colors.dip : colors.rise;
  const verb = plan.dir === 'dip' ? 'lower' : 'higher';
  const span = days === 1 ? '1 day' : `${days} days`;

  let headline: string;
  let body: string | null = null;
  if (hist.status === 'loading') headline = 'Checking the last few months of prices…';
  else if (hist.status === 'error') headline = 'The free price feed is busy. This check will be back in a minute.';
  else if (!odds || move == null || share == null) headline = 'Not enough price history to check this call.';
  else {
    const inTen = Math.round(share * 10);
    headline =
      share === 0
        ? `In the last ${lookback} days, ${plan.asset} was never ${pct(move)} or more ${verb} ${span} later.`
        : inTen === 0
          ? `Rare: in the last ${lookback} days, ${plan.asset} was ${pct(move)} or more ${verb} ${span} later less than 1 time in 10.`
          : `In the last ${lookback} days, ${plan.asset} was ${pct(move)} or more ${verb} ${span} later about ${inTen} time${inTen === 1 ? '' : 's'} in 10.`;
    body =
      plan.dir === 'dip'
        ? `So a call like this has hit ${pct(share * 100)} of the time: you'd have bought ${plan.asset} at ${usd(plan.target)}. The rest of the time you'd just keep the upfront pay.`
        : `So a call like this has hit ${pct(share * 100)} of the time: you'd have sold at ${usd(plan.target)}. The rest of the time you'd keep your ${plan.asset} and the upfront pay.`;
  }

  return (
    <Card flat color={colors.cream}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="label">Has this happened before?</T>
        {share != null ? <Text style={[styles.big, { color }]}>{pct(share * 100)}</Text> : null}
      </Row>
      <T v="bodyBold" style={{ marginTop: space.xs }}>
        {headline}
      </T>
      {body ? (
        <T v="small" style={{ marginTop: space.xs }}>
          {body}
        </T>
      ) : null}
      {share != null ? <Bar share={share} color={color} /> : null}
      {market ? <MarketLine m={market} asset={plan.asset} /> : null}
      <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
        <T v="tiny">The past doesn’t promise the future.</T>
        <CoinGeckoCredit />
      </Row>
    </Card>
  );
}

function Bar({ share, color }: { share: number; color: string }) {
  return (
    <View style={styles.bar}>
      <View style={[styles.barFill, { width: `${Math.max(2, Math.min(100, share * 100))}%`, backgroundColor: color }]} />
    </View>
  );
}

function MarketLine({ m, asset }: { m: Market; asset: string }) {
  const parts: string[] = [];
  if (m.change24h != null) parts.push(`${signed(m.change24h)} today`);
  if (m.change7d != null) parts.push(`${signed(m.change7d)} this week`);
  if (m.low24h != null && m.high24h != null) parts.push(`24h range ${usd(m.low24h)}–${usd(m.high24h)}`);
  if (!parts.length) return null;
  return (
    <T v="tiny" style={{ marginTop: space.sm }}>
      {asset} {parts.join(' · ')}
    </T>
  );
}

const styles = StyleSheet.create({
  big: { fontFamily: fonts.display, fontSize: 22, fontVariant: ['tabular-nums'] },
  bar: { height: 8, borderRadius: 4, backgroundColor: colors.line, marginTop: space.sm, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  credit: { fontFamily: fonts.body, fontSize: 12, color: colors.textFaint },
  creditLink: { color: colors.accent, textDecorationLine: 'underline' },
});
