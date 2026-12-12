// Recent price history for charts, from CoinGecko's public API (no key needed).
// PAYtience's own API has no history. CoinGecko covers the crypto, gold (PAXG) and the Ondo
// tokenized stocks PAYtience lists; private-company "model estimate" assets have no market, so no chart.
import { useEffect, useState } from 'react';

const API = 'https://api.coingecko.com/api/v3';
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

async function getJson<T>(url: string): Promise<T> {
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
