// Making or copying a call. Copying: find the closest call that is quotable right now, then open it as a real PAYtience deal.
//
// 1. plan: ask the board for this asset and side, keep the original end date if it is still offered
//    (otherwise the nearest one), and the target closest to the original.
// 2. send: firm quote (RFQ) → build open_position with the market maker as fee payer → sign on this
//    device → POST /sign (the market maker co-signs and broadcasts) → confirm on Solana.
//
// A Base stock (TSLAc…) is priced from the desk's board for the same stock on Solana (TSLAon), capped at
// the Base quote signer's 5 %. Sending: EIP-712 quote from the Base signer → Concordium check on the key
// that signed it → approve + open from this device's Base wallet (the caller pays a little test ETH).
import { PublicKey, Transaction } from '@solana/web3.js';
import { Buffer } from 'buffer';

import { friendly, type Board, type BoardCell, type BoardRow, type Product } from '@/live/api';
import { broadcast, buildOpenPositionTx, confirmSignature, fetchPosition, openedPositionPda, randomNonce, signPartial, toBase } from '@/live/chain';
import { BASE_MAX_YIELD_PCT, baseCallId, baseStock, DEPLOY, isBaseAsset, openBasePosition, quoteSignerKey, requestBaseQuote, STOCK_DECIMALS } from '@/live/base';
import { api } from '@/live/client';

import { requireVerifiedAgent } from './agent';
import { addCall, getFeed, spotOf, type Call, type Chain, type Dir } from './feed';
import { ensureEvmWallet, ensureWallet, refreshBalances } from './me';

export type Plan = {
  chain: Chain;
  /** The market maker expected to back it: a Solana key, or a Base address. */
  maker: string | null;
  asset: string;
  assetMint: string | null;
  decimals: number;
  dir: Dir;
  product: Product;
  /** Whole units: USDC for a dip call, the coin for a rise call. */
  amount: number;
  amountUsd: number;
  target: number;
  expiryTs: number;
  endsAt: number;
  /** USDC, from the live board; the firm quote can differ a little. */
  reward: number;
  rewardPct: number;
  sameDate: boolean;
  sameTarget: boolean;
};

/** Round a coin amount to 4 significant digits so the board and the quote agree on it. */
const round4 = (x: number) => Number(x.toPrecision(4));

/** The live offers for one coin, side and size: a few end dates, each with a few targets. */
export type Offers = {
  chain: Chain;
  asset: string;
  dir: Dir;
  product: Product;
  /** Whole units: USDC for a dip call, the coin for a rise call. */
  amount: number;
  assetMint: string | null;
  decimals: number;
  rows: BoardRow[];
};

/** The quote signer refuses expiries more than 120 days out. */
const BASE_MAX_DAYS = 120;

/** Offers for a Base stock: the desk's board for the same stock on Solana, sized and capped for Base. */
async function fetchBaseOffers(assetSym: string, dir: Dir, amountUsd: number): Promise<Offers> {
  const { health } = getFeed();
  const stock = baseStock(assetSym);
  const token = DEPLOY.stocks[assetSym]?.token;
  const spot = spotOf(health, assetSym);
  const deskSpot = stock ? spotOf(health, stock.deskAsset) : null;
  if (!stock || !token) throw new Error('This coin is preview-only right now. Try another one.');
  if (!spot || !deskSpot) throw new Error('No price for this coin right now. Try again in a moment.');
  const product: Product = dir === 'dip' ? 'buy_sol' : 'sell_sol';
  const amount = dir === 'dip' ? amountUsd : round4(amountUsd / spot);
  let board: Board;
  try {
    board = await api.board({ asset: stock.deskAsset, product, amount: dir === 'dip' ? amountUsd : round4(amountUsd / deskSpot) });
  } catch (e) {
    throw new Error(friendly(e));
  }
  if (!board.tradable) throw new Error('This coin is preview-only right now. Try another one.');
  const latest = Date.now() / 1000 + BASE_MAX_DAYS * 86_400;
  const rows = board.expiries
    .filter((r) => r.expiry_ts < latest)
    .map((r) => ({
      ...r,
      quotes: r.quotes
        // the board's strikes are set around the Solana token's price; keep only those on the right side of the NAV
        .filter((q) => (dir === 'dip' ? q.fixed_price < spot : q.fixed_price > spot))
        .map((q) => {
          // Base pays a share of what's locked: the USDC for a dip, the stock at today's NAV for a rise
          const pct = Math.min(q.yield_pct, BASE_MAX_YIELD_PCT);
          const lockedUsd = dir === 'dip' ? amount : amount * spot;
          return { ...q, yield_pct: pct, apr_pct: q.yield_pct > 0 ? (q.apr_pct * pct) / q.yield_pct : 0, yield_amount: String(Math.floor(lockedUsd * pct * 1e4)), mm_pubkey: DEPLOY.operator };
        })
        .sort((a, b) => (dir === 'dip' ? b.fixed_price - a.fixed_price : a.fixed_price - b.fixed_price)),
    }))
    .filter((r) => r.quotes.length > 0);
  if (!rows.length) throw new Error('No offers for this coin right now. Try again in a moment.');
  return { chain: 'base', asset: assetSym, dir, product, amount, assetMint: token, decimals: STOCK_DECIMALS, rows };
}

export async function fetchOffers(assetSym: string, dir: Dir, amountUsd: number): Promise<Offers> {
  if (isBaseAsset(assetSym)) return fetchBaseOffers(assetSym, dir, amountUsd);
  const { health } = getFeed();
  const product: Product = dir === 'dip' ? 'buy_sol' : 'sell_sol';
  const asset = health?.assets?.find((a) => a.asset === assetSym);
  const spot = spotOf(health, assetSym);
  if (dir === 'rise' && !spot) throw new Error('No price for this coin right now. Try again in a moment.');
  const amount = dir === 'dip' ? amountUsd : round4(amountUsd / (spot as number));
  let board: Board;
  try {
    board = await api.board({ asset: assetSym, product, amount });
  } catch (e) {
    throw new Error(friendly(e));
  }
  if (!board.tradable) throw new Error('This coin is preview-only right now. Try another one.');
  const rows = board.expiries
    .filter((r) => r.quotes.length > 0)
    .map((r) => ({ ...r, quotes: [...r.quotes].sort((a, b) => (dir === 'dip' ? b.fixed_price - a.fixed_price : a.fixed_price - b.fixed_price)) }));
  if (!rows.length) throw new Error('No offers for this coin right now. Try again in a moment.');
  return {
    chain: 'solana',
    asset: assetSym,
    dir,
    product,
    amount,
    assetMint: asset?.mint ?? board.mint ?? null,
    decimals: assetSym === 'SOL' ? 9 : (asset?.decimals ?? board.decimals ?? 6),
    rows,
  };
}

/** One offer (an end date and a target) as a plan to send. */
export function planOf(o: Offers, row: BoardRow, cell: BoardCell, same = { date: true, target: true }): Plan {
  const usdValue = o.dir === 'dip' ? o.amount : o.amount * cell.fixed_price;
  return {
    chain: o.chain,
    maker: cell.mm_pubkey ?? null,
    asset: o.asset,
    assetMint: o.assetMint,
    decimals: o.decimals,
    dir: o.dir,
    product: o.product,
    amount: o.amount,
    amountUsd: usdValue,
    target: cell.fixed_price,
    expiryTs: row.expiry_ts,
    endsAt: row.expiry_ts * 1000,
    reward: Number(cell.yield_amount) / 1e6,
    rewardPct: cell.yield_pct,
    sameDate: same.date,
    sameTarget: same.target,
  };
}

export async function planCopy(call: Pick<Call, 'asset' | 'dir' | 'target' | 'expiryTs'>, amountUsd: number): Promise<Plan> {
  const o = await fetchOffers(call.asset, call.dir, amountUsd);
  const row = o.rows.reduce((best, r) => (Math.abs(r.expiry_ts - call.expiryTs) < Math.abs(best.expiry_ts - call.expiryTs) ? r : best));
  const cell = row.quotes.reduce((best, q) => (Math.abs(q.fixed_price - call.target) < Math.abs(best.fixed_price - call.target) ? q : best));
  return planOf(o, row, cell, { date: row.expiry_ts === call.expiryTs, target: Math.abs(cell.fixed_price - call.target) < 1e-9 });
}

export type Step = 'quote' | 'verify' | 'sign' | 'cosign' | 'approve' | 'open' | 'confirm';

/** A calm message for the screen, with the raw reason kept as `detail` for the small print. */
export class CopyError extends Error {
  detail: string;
  constructor(e: unknown) {
    const raw = e instanceof Error ? e.message : String(e);
    // A failed simulation with "insufficient funds" (token error 0x1) at co-sign time means the market maker
    // can't back this size right now: on devnet that is usually its SOL running low.
    const makerShort = /custom program error: 0x1\b|insufficient lamports/i.test(raw);
    super(makerShort ? 'The market maker can’t back this call right now. Nothing was taken. Try $25, or copy a BTC, ETH or stock call.' : friendly(e));
    this.detail = raw;
  }
}

export type Sent = { address: string; signature: string | null; reward: number; call: Call };

/** A Base call: signed quote → Concordium check on its signer → approve + open from this device's Base wallet. */
async function sendBaseCopy(plan: Plan, onStep: (s: Step) => void): Promise<Sent> {
  const account = await ensureEvmWallet();
  // what the contract locks: for a dip, USDC = stock units × target, so size the stock from the USDC
  const units = plan.dir === 'dip' ? plan.amount / plan.target : plan.amount;
  const amount = BigInt(Math.floor(units * 10 ** STOCK_DECIMALS));

  onStep('quote');
  const signed = await requestBaseQuote({
    user: account.address,
    symbol: plan.asset,
    product: plan.dir === 'dip' ? 1 : 0,
    amount,
    strike: toBase(plan.target, 6),
    expiry: plan.expiryTs,
    yieldPct: plan.rewardPct,
  }).catch((e) => {
    throw new CopyError(e);
  });

  // The gate, on the key that signed this quote: the contract only opens it if that key is the maker's.
  onStep('verify');
  await quoteSignerKey(signed).catch((e) => {
    throw new CopyError(e);
  });
  await requireVerifiedAgent(signed.quote.maker);

  let sentOpen = false;
  let result: { id: bigint; hash: string };
  try {
    result = await openBasePosition(account, signed, (s) => {
      if (s === 'open') sentOpen = true;
      onStep(s);
    });
  } catch (e) {
    if (!sentOpen) throw new CopyError(e);
    const err = new CopyError(e);
    err.message = 'Not sure it landed on Base. Check the feed in a minute before trying again.';
    throw err;
  }

  const q = signed.quote;
  const reward = Number(q.premium) / 1e6;
  const stake = plan.dir === 'dip' ? Number((q.amount * q.strike) / 10n ** BigInt(STOCK_DECIMALS)) / 1e6 : Number(q.amount) / 10 ** STOCK_DECIMALS;
  const stakeUsd = plan.dir === 'dip' ? stake : stake * plan.target;
  const address = baseCallId(result.id);
  const call: Call = {
    chain: 'base',
    address,
    user: account.address,
    marketMaker: q.maker,
    asset: plan.asset,
    assetMint: q.asset,
    decimals: STOCK_DECIMALS,
    dir: plan.dir,
    target: plan.target,
    expiryTs: plan.expiryTs,
    endsAt: plan.endsAt,
    stake,
    stakeUsd,
    reward,
    rewardPct: stakeUsd > 0 ? (reward / stakeUsd) * 100 : 0,
    settled: false,
    calledAt: Date.now(),
  };
  addCall(call);
  void refreshBalances();
  return { address, signature: result.hash, reward, call };
}

export async function sendCopy(plan: Plan, onStep: (s: Step) => void): Promise<Sent> {
  if (plan.chain === 'base') return sendBaseCopy(plan, onStep);
  const kp = await ensureWallet();
  const { health } = getFeed();
  if (!health) throw new Error('Can’t reach PAYtience. Check your connection and try again.');
  const nonce = randomNonce();
  const fixedPrice = toBase(plan.target, 6);
  const amountBase = toBase(plan.amount, plan.dir === 'dip' ? 6 : plan.decimals);

  onStep('quote');
  const quote = await api
    .rfq({ asset: plan.asset, product: plan.product, fixedPrice, expiryTs: plan.expiryTs, amount: amountBase, userPubkey: kp.publicKey.toBase58(), nonce })
    .catch((e) => {
      throw new CopyError(e);
    });
  if (quote.type === 'rfq_decline') throw new CopyError(new Error(quote.reason));

  // The gate: only a market maker with a valid Verified by Concordium badge may co-sign. Checked on the
  // key named in this firm quote, which is the key the transaction below makes the co-signer.
  onStep('verify');
  await requireVerifiedAgent(quote.mm_pubkey);

  const params = {
    user: kp.publicKey,
    mm: new PublicKey(quote.mm_pubkey),
    usdcMint: new PublicKey(health.usdc_mint),
    assetMint: plan.assetMint ? new PublicKey(plan.assetMint) : null,
    product: plan.product,
    fixedPrice,
    expiryTs: plan.expiryTs,
    amount: amountBase,
    yieldAmount: BigInt(quote.yield_amount),
    nonce,
  };
  const address = openedPositionPda(params).toBase58();

  onStep('sign');
  const tx = await buildOpenPositionTx(params);
  const userSigned = signPartial(tx, kp);

  onStep('cosign');
  let signature: string | null = null;
  try {
    const res = await api.sign(userSigned);
    if (res.type === 'sign_rejection') throw new Error(res.reason);
    signature = res.signature ?? null;
    if (!signature) {
      // co-signed but not broadcast: send it ourselves
      const full = Transaction.from(Buffer.from(res.tx_base64, 'base64'));
      signature = await broadcast(Buffer.from(full.serialize()).toString('base64'));
    }
    onStep('confirm');
    await confirmSignature(signature);
  } catch (e) {
    // never say "nothing was taken" without checking: the deal may have landed anyway
    const landed = await fetchPosition(address).catch(() => null);
    if (!landed) throw new CopyError(e);
  }

  const reward = Number(quote.yield_amount) / 1e6;
  const call: Call = {
    chain: 'solana',
    address,
    user: kp.publicKey.toBase58(),
    marketMaker: quote.mm_pubkey,
    asset: plan.asset,
    assetMint: plan.assetMint,
    decimals: plan.decimals,
    dir: plan.dir,
    target: plan.target,
    expiryTs: plan.expiryTs,
    endsAt: plan.endsAt,
    stake: plan.amount,
    stakeUsd: plan.amountUsd,
    reward,
    rewardPct: plan.amountUsd > 0 ? (reward / plan.amountUsd) * 100 : 0,
    settled: false,
    calledAt: Date.now(),
  };
  addCall(call);
  void refreshBalances();
  return { address, signature, reward, call };
}
