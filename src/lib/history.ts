// Recent price history for charts, plus market numbers and the odds check, from the CoinGecko API.
// PAYtience's own API has no history. CoinGecko covers the crypto, gold (PAXG) and the Ondo
// tokenized stocks PAYtience lists; private-company "model estimate" assets have no market, so no chart.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

// Where CoinGecko calls go. The deployed web app uses its own cached proxy (functions/api/cg), which
// holds the API key server side. A phone build can point at that proxy with EXPO_PUBLIC_COINGECKO_PROXY.
// Local dev falls back to CoinGecko's public API, no key.
function apiBase(): string {
  const env = process.env.EXPO_PUBLIC_COINGECKO_PROXY;
  if (env) return env.replace(/\/+$/, '');
  if (Platform.OS === 'web' && typeof location !== 'undefined' && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return '/api/cg';
  return 'https://api.coingecko.com/api/v3';
}
const API = apiBase();
const CACHE_MS = 10 * 60_000; // the free API is rate-limited; charts don't need to be fresher than this

// PAYtience desk symbol → CoinGecko coin id. Anything missing is looked up by exact symbol once.
export const KNOWN_COINGECKO_IDS: Record<string, string> = {
  SOL: 'solana',
  WBTC: 'bitcoin',
  WETH: 'ethereum',
  JUP: 'jupiter-exchange-solana',
  PYTH: 'pyth-network',
  RAY: 'raydium',
  SKR: 'seeker',
  PAXG: 'pax-gold',
  TSLAon: 'tesla-ondo-tokenized-stock',
  NVDAon: 'nvidia-ondo-tokenized-stock',
  AAPLon: 'apple-ondo-tokenized-stock',
  MSFTon: 'microsoft-ondo-tokenized-stock',
  AMZNon: 'amazon-ondo-tokenized-stock',
  GOOGLon: 'alphabet-class-a-ondo-tokenized-stock',
  NFLXon: 'netflix-ondo-tokenized-stock',
  COINon: 'coinbase-ondo-tokenized-stock',
  MSTRon: 'microstrategy-ondo-tokenized-stock',
  METAon: 'meta-platforms-ondo-tokenized-stock',
  SPYon: 'spdr-s-p-500-etf-ondo-tokenized-etf',
  QQQon: 'invesco-qqq-etf-ondo-tokenized-etf',
  HYNIXon: 'sk-hynix-ondo-tokenized',
  // Coinbase tokenized stocks on Base: charted with the same stock's Ondo token, which follows it
  TSLAc: 'tesla-ondo-tokenized-stock',
  NVDAc: 'nvidia-ondo-tokenized-stock',
  AAPLc: 'apple-ondo-tokenized-stock',
  MSFTc: 'microsoft-ondo-tokenized-stock',
  AMZNc: 'amazon-ondo-tokenized-stock',
  GOOGLc: 'alphabet-class-a-ondo-tokenized-stock',
  METAc: 'meta-platforms-ondo-tokenized-stock',
  MSTRc: 'microstrategy-ondo-tokenized-stock',
};
// Private companies: PAYtience prices them from a model, so we never use these tokens' prices,
// only their logos (PreStocks tokenized pre-IPO shares on Solana, listed on CoinGecko).
export const LOGO_ONLY_COINGECKO_IDS: Record<string, string> = {
  ANTHROPIC: 'anthropic-prestocks-2',
  OPENAI: 'openai-prestocks-2',
  SPACEX: 'spacex-prestocks-2',
  ANDURIL: 'anduril-prestocks-2',
  NEURALINK: 'neuralink-prestocks',
  FIGUREAI: 'figure-ai-prestocks',
  KALSHI: 'kalshi-prestocks',
  POLYMARKET: 'polymarket-prestocks',
};
// Not traded anywhere: PAYtience prices these from a model.
const NO_MARKET = new Set([
  'ANTHROPIC',
  'OPENAI',
  'SPACEX',
  'ANDURIL',
  'NEURALINK',
  'FIGUREAI',
  'KALSHI',
  'POLYMARKET',
]);

export type Point = { t: number; p: number }; // ms, USD

const ids: Record<string, string | null> = { ...KNOWN_COINGECKO_IDS };
const cache = new Map<string, { at: number; points: Point[] }>();

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET JSON, waiting and trying again (twice) when the API says it's busy. */
async function getJson<T>(url: string): Promise<T> {
  for (const delay of [2_000, 6_000]) {
    try {
      return await getOnce<T>(url);
    } catch (e) {
      if (!(e instanceof Error && e.message === 'busy')) throw e;
      await wait(delay);
    }
  }
  return getOnce<T>(url);
}

async function getOnce<T>(url: string): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10_000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (r.status === 429) throw new Error('busy');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function coinId(asset: string): Promise<string | null> {
  if (asset in ids) return ids[asset];
  const j = await getJson<{ coins?: { id: string; symbol: string }[] }>(
    `${API}/search?query=${encodeURIComponent(asset)}`,
  );
  const hit = j.coins?.find((c) => c.symbol.toUpperCase() === asset.toUpperCase());
  ids[asset] = hit?.id ?? null;
  return ids[asset];
}

export function hasChart(asset: string): boolean {
  return !NO_MARKET.has(asset);
}

/** Prices over the last `days` (hourly for 2–90 days). null = no chart exists for this asset. */
export async function fetchHistory(asset: string, days: number): Promise<Point[] | null> {
  if (!hasChart(asset)) return null;
  const key = `${asset}:${days}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.points;
  const id = await coinId(asset);
  if (!id) return null;
  const j = await getJson<{ prices?: [number, number][] }>(
    `${API}/coins/${id}/market_chart?vs_currency=usd&days=${days}`,
  );
  const points = (j.prices ?? []).map(([t, p]) => ({ t, p }));
  cache.set(key, { at: Date.now(), points });
  return points;
}

export type History =
  { status: 'loading' } | { status: 'none' } | { status: 'error' } | { status: 'ok'; points: Point[] };

export function useHistory(asset: string, days: number): History {
  const [h, setH] = useState<{ key: string; value: History }>({ key: '', value: { status: 'loading' } });
  const key = `${asset}:${days}`;
  useEffect(() => {
    let live = true;
    fetchHistory(asset, days)
      .then(
        (points) =>
          live && setH({ key, value: points && points.length > 1 ? { status: 'ok', points } : { status: 'none' } }),
      )
      .catch(() => live && setH({ key, value: { status: 'error' } }));
    return () => {
      live = false;
    };
  }, [asset, days, key]);
  return h.key === key ? h.value : { status: 'loading' };
}

/**
 * The market price nearest to a moment (ms), from CoinGecko's range endpoint (5-minute points
 * for recent ranges). null if the asset has no market or nothing was traded close to then.
 */
export async function priceAt(asset: string, ms: number): Promise<number | null> {
  if (!hasChart(asset)) return null;
  const id = await coinId(asset);
  if (!id) return null;
  const pad = 3 * 3_600_000; // look 3 hours either side
  const j = await getJson<{ prices?: [number, number][] }>(
    `${API}/coins/${id}/market_chart/range?vs_currency=usd&from=${Math.floor((ms - pad) / 1000)}&to=${Math.ceil((ms + pad) / 1000)}`,
  );
  let best: [number, number] | null = null;
  for (const pt of j.prices ?? []) if (!best || Math.abs(pt[0] - ms) < Math.abs(best[0] - ms)) best = pt;
  return best && Math.abs(best[0] - ms) <= pad ? best[1] : null;
}

/* ------------------------------------------------------------ market snapshot */

export type Market = {
  price: number;
  change24h: number | null; // %
  change7d: number | null; // %
  marketCap: number | null;
  volume24h: number | null;
  high24h: number | null;
  low24h: number | null;
  ath: number | null;
  athChange: number | null; // % from the all-time high
};

const markets = new Map<string, { at: number; m: Market | null }>();

/** Today's market numbers for a coin, from CoinGecko's /coins/markets. null = no market. */
export async function fetchMarket(asset: string): Promise<Market | null> {
  if (!hasChart(asset)) return null;
  const hit = markets.get(asset);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.m;
  const id = await coinId(asset);
  if (!id) return null;
  type Row = {
    current_price: number;
    market_cap: number | null;
    total_volume: number | null;
    high_24h: number | null;
    low_24h: number | null;
    ath: number | null;
    ath_change_percentage: number | null;
    price_change_percentage_24h_in_currency?: number | null;
    price_change_percentage_7d_in_currency?: number | null;
  };
  const rows = await getJson<Row[]>(`${API}/coins/markets?vs_currency=usd&ids=${id}&price_change_percentage=24h,7d`);
  const r = rows[0];
  const m: Market | null = r
    ? {
        price: r.current_price,
        change24h: r.price_change_percentage_24h_in_currency ?? null,
        change7d: r.price_change_percentage_7d_in_currency ?? null,
        marketCap: r.market_cap || null,
        volume24h: r.total_volume || null,
        high24h: r.high_24h,
        low24h: r.low_24h,
        ath: r.ath,
        athChange: r.ath_change_percentage,
      }
    : null;
  markets.set(asset, { at: Date.now(), m });
  return m;
}

export function useMarket(asset: string): Market | null | undefined {
  const [m, setM] = useState<{ asset: string; m: Market | null | undefined }>({ asset: '', m: undefined });
  useEffect(() => {
    let live = true;
    fetchMarket(asset)
      .then((x) => live && setM({ asset, m: x }))
      .catch(() => live && setM({ asset, m: null }));
    return () => {
      live = false;
    };
  }, [asset]);
  return m.asset === asset ? m.m : undefined;
}

/* ------------------------------------------------------------------- odds check */

export type Odds = { hits: number; total: number; days: number; lookback: number };

/**
 * How often, over CoinGecko's price history, the price `horizonMs` after any moment ended at or past
 * the same move a call needs (`need` = target / price now). Every hour (or day) in the history is a
 * starting point. A rough guide from the past, not a forecast.
 */
export function oddsFrom(points: Point[], horizonMs: number, need: number, dir: 'dip' | 'rise'): { hits: number; total: number } | null {
  if (points.length < 10 || horizonMs <= 0 || !(need > 0)) return null;
  const step = points.length > 1 ? (points[points.length - 1].t - points[0].t) / (points.length - 1) : 0;
  const slack = Math.max(step * 1.5, 30 * 60_000);
  let hits = 0;
  let total = 0;
  let j = 0;
  for (let i = 0; i < points.length; i++) {
    const want = points[i].t + horizonMs;
    while (j < points.length && points[j].t < want) j++;
    if (j >= points.length) break;
    if (points[j].t - want > slack) continue;
    const ratio = points[j].p / points[i].p;
    total++;
    if (dir === 'dip' ? ratio <= need : ratio >= need) hits++;
  }
  return total >= 20 ? { hits, total } : null;
}
