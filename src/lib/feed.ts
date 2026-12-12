// The public feed: every PAYtience deal on Solana devnet and on Base Sepolia, read straight from chain
// and shown as a call.
//
// - A Buy Low deal is a ⬇ dip call: the caller locks USDC and buys the coin at the target if it dips there.
// - A Sell High deal is a ⬆ rise call: the caller locks the coin and sells it at the target if it rises there.
// - The reward is the USDC the market maker paid upfront, in the same transaction.
//
// Hit or miss uses the settlement price PAYtience posts on chain. Devnet has none posted yet, so until
// one is, an ended call is judged by the market price when it ended (CoinGecko), and labelled that way.
//
// Base calls (Coinbase tokenized stocks, TSLAc…) come from the PaytienceBase contract. Their coins join the
// desk's asset list here, priced at Coinbase's NAV, so every screen lists and prices them like the rest.
import { PublicKey } from '@solana/web3.js';

import { friendly, type DeskAsset, type DeskHealth } from '@/live/api';
import { BASE_STOCKS, baseCallId, DEPLOY, fetchAllBasePositions, fetchBaseNavs, STOCK_DECIMALS, symbolOfToken, type BasePositionRow } from '@/live/base';
import { connection, fetchAllPositions, fetchSettlementPrices, type PositionRow } from '@/live/chain';
import { api } from '@/live/client';
import { RPC_URL } from '@/live/config';

import { priceAt } from './history';
import { createStore, loadJson, saveJson } from './store';

export type Dir = 'dip' | 'rise';

export type Chain = 'solana' | 'base';

export type Call = {
  chain: Chain;
  /** Solana: the position account. Base: `base-<position id>`. */
  address: string;
  user: string;
  marketMaker: string;
  asset: string;
  assetMint: string | null;
  decimals: number;
  dir: Dir;
  /** USD per whole coin. */
  target: number;
  /** Unix seconds, as on chain. */
  expiryTs: number;
  /** ms */
  endsAt: number;
  /** Whole units: USDC for a dip call, the coin for a rise call. */
  stake: number;
  stakeUsd: number;
  /** USDC paid upfront. */
  reward: number;
  rewardPct: number;
  settled: boolean;
  /** ms, from the block time of the call's first transaction; null until looked up. */
  calledAt: number | null;
};

export type Final = { price: number; source: 'chain' | 'market' };

type FeedState = {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  health: DeskHealth | null;
  calls: Call[];
  /** Keyed by finalKey; missing means not known yet. */
  finals: Record<string, Final>;
  updatedAt: number;
};

const feed = createStore<FeedState>({ status: 'loading', error: null, health: null, calls: [], finals: {}, updatedAt: 0 });
export const useFeed = feed.use;
export const getFeed = feed.get;

export const finalKey = (c: Pick<Call, 'asset' | 'expiryTs'>) => `${c.asset}:${c.expiryTs}`;

/* ------------------------------------------------------------ saved lookups */

const CALLED_KEY = 'calledit:called-at:v1';
const FINALS_KEY = 'calledit:finals:v1';
let calledAt: Record<string, number> = {};
let savedFinals: Record<string, Final> = {};
let hydrated: Promise<void> | null = null;
function hydrate() {
  hydrated ??= Promise.all([loadJson<Record<string, number>>(CALLED_KEY, {}), loadJson<Record<string, Final>>(FINALS_KEY, {})]).then(([a, f]) => {
    calledAt = { ...a, ...calledAt };
    savedFinals = { ...f, ...savedFinals };
  });
  return hydrated;
}

/* ------------------------------------------------------------------ decode */

function toCall(r: PositionRow, byMint: Map<string, DeskAsset>): Call | null {
  let asset = 'SOL';
  let decimals = 9;
  if (r.assetMint) {
    const a = byMint.get(r.assetMint);
    if (!a) return null; // an asset PAYtience no longer lists
    asset = a.asset;
    decimals = a.decimals ?? 6;
  }
  const dir: Dir = r.product === 'buy_sol' ? 'dip' : 'rise';
  const target = Number(r.fixedPrice) / 1e6;
  const stake = dir === 'dip' ? Number(r.userCollateral) / 1e6 : Number(r.userCollateral) / 10 ** decimals;
  const stakeUsd = dir === 'dip' ? stake : stake * target;
  const reward = Number(r.yieldAmount) / 1e6;
  return {
    chain: 'solana',
    address: r.address,
    user: r.user,
    marketMaker: r.marketMaker,
    asset,
    assetMint: r.assetMint,
    decimals,
    dir,
    target,
    expiryTs: r.expiryTs,
    endsAt: r.expiryTs * 1000,
    stake,
    stakeUsd,
    reward,
    rewardPct: stakeUsd > 0 ? (reward / stakeUsd) * 100 : 0,
    settled: r.settled,
    calledAt: calledAt[r.address] ?? null,
  };
}

function toBaseCall(r: BasePositionRow): Call | null {
  const asset = symbolOfToken(r.asset);
  if (!asset) return null;
  const dir: Dir = r.product === 1 ? 'dip' : 'rise';
  const target = Number(r.strike) / 1e6;
  const stake = dir === 'dip' ? Number(r.notional) / 1e6 : Number(r.amount) / 10 ** STOCK_DECIMALS;
  const stakeUsd = dir === 'dip' ? stake : stake * target;
  const reward = Number(r.premium) / 1e6;
  return {
    chain: 'base',
    address: baseCallId(r.id),
    user: r.user,
    marketMaker: r.maker,
    asset,
    assetMint: r.asset,
    decimals: STOCK_DECIMALS,
    dir,
    target,
    expiryTs: r.expiry,
    endsAt: r.expiry * 1000,
    stake,
    stakeUsd,
    reward,
    rewardPct: stakeUsd > 0 ? (reward / stakeUsd) * 100 : 0,
    settled: r.state === 2,
    calledAt: r.openedAt * 1000,
  };
}

/** The Base stocks as desk assets: priced at Coinbase's NAV, with the vol and dates of the stock they're quoted as. */
function withBaseAssets(health: DeskHealth | null, navs: Record<string, number>): DeskHealth | null {
  if (!health) return health;
  const assets = (health.assets ?? []).filter((a) => a.venue !== 'base');
  for (const s of BASE_STOCKS) {
    const t = DEPLOY.stocks[s.symbol];
    const desk = assets.find((a) => a.asset === s.deskAsset);
    if (!t || !desk) continue;
    assets.push({
      asset: s.symbol,
      underlying: s.underlying,
      venue: 'base',
      synthetic: false,
      tradable: desk.tradable,
      fresh: navs[s.symbol] != null,
      spot: navs[s.symbol] ?? desk.spot,
      atm_vol: desk.atm_vol,
      expiries: desk.expiries,
      mint: t.token,
      decimals: STOCK_DECIMALS,
      expiry_time_of_day: desk.expiry_time_of_day,
    });
  }
  return { ...health, assets };
}

/* ----------------------------------------------------------------- refresh */

// Base is read on its own: if its RPC fails, the last Base calls stay and the Solana feed still loads.
let baseRows: BasePositionRow[] = [];
let baseNavs: Record<string, number> = {};
async function refreshBase() {
  const [rows, navs] = await Promise.all([fetchAllBasePositions().catch(() => null), fetchBaseNavs().catch(() => null)]);
  if (rows) baseRows = rows;
  if (navs && Object.keys(navs).length) baseNavs = { ...baseNavs, ...navs };
}

let inflight: Promise<void> | null = null;

export function refreshFeed(): Promise<void> {
  inflight ??= (async () => {
    await hydrate();
    try {
      const [deskHealth, rows] = await Promise.all([api.health(8000).catch(() => feed.get().health), fetchAllPositions(), refreshBase()]);
      const health = withBaseAssets(deskHealth, baseNavs);
      const byMint = new Map((health?.assets ?? []).filter((a) => a.mint).map((a) => [a.mint as string, a]));
      const calls = [
        ...rows.map((r) => toCall(r, byMint)),
        ...baseRows.map(toBaseCall),
      ].filter((c): c is Call => c !== null);
      // keep calls made on this device that the RPC hasn't returned yet
      const fresh = feed.get().calls.filter((c) => c.calledAt && Date.now() - c.calledAt < 120_000 && !calls.some((x) => x.address === c.address));
      const finals = { ...feed.get().finals };
      for (const c of calls) if (!finals[finalKey(c)] && savedFinals[finalKey(c)]) finals[finalKey(c)] = savedFinals[finalKey(c)];
      feed.set({ status: 'ready', error: null, health, calls: [...fresh, ...calls], finals, updatedAt: Date.now() });
      void fillCalledAt(calls.filter((c) => c.chain === 'solana'));
      void fillFinals(calls, rows);
    } catch (e) {
      feed.set({ status: feed.get().calls.length ? 'ready' : 'error', error: friendly(e) });
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

let timer: ReturnType<typeof setInterval> | null = null;
/** Load the feed once and keep it fresh every 30 s. */
export function startFeed() {
  if (timer) return;
  void refreshFeed();
  timer = setInterval(() => void refreshFeed(), 30_000);
}

/** Show a call made on this device straight away, before the RPC lists it. */
export function addCall(call: Call) {
  if (call.calledAt) {
    calledAt[call.address] = call.calledAt;
    void saveJson(CALLED_KEY, calledAt);
  }
  feed.set({ calls: [call, ...feed.get().calls.filter((c) => c.address !== call.address)] });
}

/* ------------------------------------------------------------- called at */

async function rpcBatch<T>(method: string, params: unknown[][]): Promise<(T | null)[]> {
  const r = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(params.map((p, id) => ({ jsonrpc: '2.0', id, method, params: p }))),
  });
  const j: unknown = await r.json();
  if (!Array.isArray(j)) throw new Error('batch refused');
  const out: (T | null)[] = params.map(() => null);
  for (const item of j as { id?: number; result?: T }[]) if (typeof item.id === 'number' && item.result !== undefined) out[item.id] = item.result;
  return out;
}

type Sig = { blockTime?: number | null };

async function fillCalledAt(calls: Call[]) {
  const missing = calls.filter((c) => calledAt[c.address] == null).map((c) => c.address);
  if (!missing.length) return;
  for (let i = 0; i < missing.length; i += 20) {
    const chunk = missing.slice(i, i + 20);
    let results: (Sig[] | null)[];
    try {
      results = await rpcBatch<Sig[]>('getSignaturesForAddress', chunk.map((a) => [a, { limit: 20 }]));
    } catch {
      results = [];
      for (const a of chunk) results.push(await connection().getSignaturesForAddress(new PublicKey(a), { limit: 20 }).catch(() => null));
    }
    chunk.forEach((addr, j) => {
      const times = (results[j] ?? []).map((s) => s.blockTime).filter((t): t is number => typeof t === 'number');
      if (times.length) calledAt[addr] = Math.min(...times) * 1000;
    });
  }
  void saveJson(CALLED_KEY, calledAt);
  feed.set({ calls: feed.get().calls.map((c) => (c.calledAt == null && calledAt[c.address] ? { ...c, calledAt: calledAt[c.address] } : c)) });
}

/* ------------------------------------------------------------------ finals */

const SETTLE_AFTER_MS = 10 * 60_000; // give market data a few minutes to land
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Coinbase's public candles allow browsers and rarely rate-limit; CoinGecko covers the stock tokens.
const COINBASE: Record<string, string> = { SOL: 'SOL-USD', WBTC: 'BTC-USD', WETH: 'ETH-USD', PAXG: 'PAXG-USD' };

/** The price when a 5-minute candle opened at (or just before) `ms`, from Coinbase. */
async function coinbaseAt(product: string, ms: number): Promise<number | null> {
  const start = new Date(ms - 15 * 60_000).toISOString();
  const end = new Date(ms + 15 * 60_000).toISOString();
  const r = await fetch(`https://api.exchange.coinbase.com/products/${product}/candles?granularity=300&start=${start}&end=${end}`);
  if (!r.ok) return null;
  const rows = (await r.json()) as [number, number, number, number, number, number][]; // [time s, low, high, open, close, volume]
  if (!Array.isArray(rows) || !rows.length) return null;
  const bucket = Math.floor(ms / 300_000) * 300;
  const exact = rows.find((row) => row[0] === bucket);
  if (exact) return exact[3];
  const nearest = rows.reduce((best, row) => (Math.abs(row[0] * 1000 - ms) < Math.abs(best[0] * 1000 - ms) ? row : best));
  return nearest[4];
}

async function marketPriceAt(asset: string, ms: number): Promise<{ price: number | null; slow: boolean }> {
  const product = COINBASE[asset];
  if (product) return { price: await coinbaseAt(product, ms).catch(() => null), slow: false };
  return { price: await priceAt(asset, ms), slow: true };
}
let finalsBusy = false;

async function fillFinals(calls: Call[], rows: PositionRow[]) {
  if (finalsBusy) return;
  finalsBusy = true;
  try {
    const now = Date.now();
    const ended = calls.filter((c) => c.endsAt + SETTLE_AFTER_MS < now);
    if (!ended.length) return;
    const finals = { ...feed.get().finals };
    // 1. prices posted on chain: the real settlement. A settled Base position carries its own.
    for (const c of ended) {
      if (c.chain !== 'base') continue;
      const r = baseRows.find((b) => baseCallId(b.id) === c.address);
      if (r && r.state === 2 && r.settlePrice > 0n) finals[finalKey(c)] = { price: Number(r.settlePrice) / 1e6, source: 'chain' };
    }
    try {
      const endedRows = rows.filter((r) => ended.some((c) => c.address === r.address));
      const posted = await fetchSettlementPrices(endedRows);
      for (const c of ended) {
        const p = posted[`${c.assetMint ?? 'SOL'}:${c.expiryTs}`];
        if (p) finals[finalKey(c)] = { price: Number(p.price) / 1e6, source: 'chain' };
      }
      feed.set({ finals: { ...finals } });
    } catch {
      // try again on the next refresh
    }
    // 2. the market price when the call ended, one asset and date at a time
    const todo = [...new Map(ended.filter((c) => !finals[finalKey(c)]).map((c) => [finalKey(c), c])).values()];
    // fast sources first, so most calls are judged within a second or two
    todo.sort((a, b) => Number(!COINBASE[a.asset]) - Number(!COINBASE[b.asset]));
    for (const c of todo) {
      const k = finalKey(c);
      let slow = true;
      try {
        const r = await marketPriceAt(c.asset, c.endsAt);
        slow = r.slow;
        if (r.price != null) {
          finals[k] = { price: r.price, source: 'market' };
          savedFinals[k] = finals[k];
          void saveJson(FINALS_KEY, savedFinals);
          feed.set({ finals: { ...finals } });
        }
      } catch {
        // rate limited or no market: leave it as "waiting"
      }
      await sleep(slow ? 2500 : 150);
    }
  } finally {
    finalsBusy = false;
  }
}

/* ----------------------------------------------------------------- reading */

export function spotOf(health: DeskHealth | null, asset: string): number | null {
  const a = health?.assets?.find((x) => x.asset === asset);
  return a?.spot ?? (asset === 'SOL' ? (health?.price.spot ?? null) : null);
}

export type Status =
  | { kind: 'live'; spot: number | null; hitting: boolean; /** fraction the price still has to move, signed */ move: number | null }
  | { kind: 'waiting' }
  | { kind: 'hit'; final: Final }
  | { kind: 'missed'; final: Final };

export function statusOf(c: Call, health: DeskHealth | null, finals: Record<string, Final>, now: number): Status {
  if (now < c.endsAt) {
    const spot = spotOf(health, c.asset);
    const hitting = spot != null && (c.dir === 'dip' ? spot <= c.target : spot >= c.target);
    return { kind: 'live', spot, hitting, move: spot ? (c.target - spot) / spot : null };
  }
  const f = finals[finalKey(c)];
  if (!f) return { kind: 'waiting' };
  const hit = c.dir === 'dip' ? f.price <= c.target : f.price >= c.target;
  return hit ? { kind: 'hit', final: f } : { kind: 'missed', final: f };
}

export type CallerStats = { address: string; calls: number; live: number; earned: number; staked: number; hits: number; judged: number };

export function leaderboard(calls: Call[], finals: Record<string, Final>, now: number): CallerStats[] {
  const by = new Map<string, CallerStats>();
  for (const c of calls) {
    const s = by.get(c.user) ?? { address: c.user, calls: 0, live: 0, earned: 0, staked: 0, hits: 0, judged: 0 };
    s.calls += 1;
    s.earned += c.reward;
    s.staked += c.stakeUsd;
    if (now < c.endsAt) s.live += 1;
    else {
      const f = finals[finalKey(c)];
      if (f) {
        s.judged += 1;
        if (c.dir === 'dip' ? f.price <= c.target : f.price >= c.target) s.hits += 1;
      }
    }
    by.set(c.user, s);
  }
  return [...by.values()].sort((a, b) => b.earned - a.earned || b.calls - a.calls);
}

export type Crowd = { asset: string; dip: number; rise: number; total: number };

/** How the crowd is calling each asset right now: open calls only, busiest first. */
export function crowd(calls: Call[], now: number): Crowd[] {
  const by = new Map<string, Crowd>();
  for (const c of calls) {
    if (now >= c.endsAt) continue;
    const s = by.get(c.asset) ?? { asset: c.asset, dip: 0, rise: 0, total: 0 };
    s[c.dir] += 1;
    s.total += 1;
    by.set(c.asset, s);
  }
  return [...by.values()].sort((a, b) => b.total - a.total);
}

/** "⬇ SOL dips to $55" */
export const verb = (dir: Dir) => (dir === 'dip' ? 'dips to' : 'rises to');
export const arrow = (dir: Dir) => (dir === 'dip' ? '⬇' : '⬆');
