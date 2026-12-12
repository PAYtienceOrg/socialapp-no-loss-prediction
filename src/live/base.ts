/**
 * PAYtience on Base: Coinbase tokenized stocks (TSLAc, NVDAc, …) traded through the PaytienceBase
 * contract on Base Sepolia. Ported from dashboard-breezepocket (src/lib/base.ts, base/src/PaytienceBase.sol).
 *
 * - Sepolia has no tokenized stocks, so the contract trades test copies with Chainlink-shaped NAV feeds.
 *   Prices shown are Coinbase's real NAVs, read from their Chainlink feeds on Base mainnet.
 * - The market maker signs an EIP-712 quote (POST /api/base/quote on app.paytience.app). The caller sends
 *   approve + open from their own wallet and pays a little test ETH for gas: open() requires
 *   msg.sender == quote.user, so the market maker can't sponsor it the way it does on Solana.
 * - The yield % comes from the Solana desk's board for the same stock (TSLAc → TSLAon).
 */
import './polyfills';

import {
  createPublicClient,
  createWalletClient,
  decodeEventLog,
  hashTypedData,
  http,
  isAddressEqual,
  recoverPublicKey,
  type Address,
  type Hex,
  type LocalAccount,
} from 'viem';
import { publicKeyToAddress } from 'viem/accounts';
import { base, baseSepolia } from 'viem/chains';

import deployment from '@/data/base-sepolia.json';

export const BASE_API_URL: string = (process.env.EXPO_PUBLIC_BASE_API_URL || 'https://app.paytience.app').replace(/\/+$/, '');
export const BASE_RPC: string = process.env.EXPO_PUBLIC_BASE_RPC || 'https://sepolia.base.org';
const BASE_MAINNET_RPC = 'https://mainnet.base.org';
export const BASE_EXPLORER = 'https://sepolia.basescan.org';
export const baseTxUrl = (hash: string) => `${BASE_EXPLORER}/tx/${hash}`;
export const baseAddrUrl = (addr: string) => `${BASE_EXPLORER}/address/${addr}`;
/** CAIP-2 id of Base Sepolia, the namespace the maker's key is registered under on Concordium. */
export const BASE_NAMESPACE = `eip155:${baseSepolia.id}`;

export const STOCK_DECIMALS = 8;
export const USDC_DECIMALS = 6;
/** The test feeds and quotes never pay more than this share upfront (the quote signer's cap). */
export const BASE_MAX_YIELD_PCT = 5;

type Deployment = {
  chainId: number;
  paytience: Address;
  usdc: Address;
  operator: Address;
  operatorPublicKey: Hex;
  stocks: Record<string, { token: Address; feed: Address }>;
};
export const DEPLOY = deployment as Deployment;

export type BaseStock = {
  /** Coinbase's ticker: the stock's symbol with a lowercase c. */
  symbol: string;
  /** The desk asset the market maker prices this stock as (the same options chain). */
  deskAsset: string;
  underlying: string;
  /** Coinbase's Chainlink NAV feed on Base mainnet. */
  mainnetFeed: Address;
};

/** Coinbase tokenized stocks with a Chainlink NAV feed on Base that the desk prices options for. */
export const BASE_STOCKS: BaseStock[] = [
  { symbol: 'TSLAc', deskAsset: 'TSLAon', underlying: 'TSLA', mainnetFeed: '0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4' },
  { symbol: 'NVDAc', deskAsset: 'NVDAon', underlying: 'NVDA', mainnetFeed: '0x04689a41629776563E6822F76f2e57D148d28513' },
  { symbol: 'AAPLc', deskAsset: 'AAPLon', underlying: 'AAPL', mainnetFeed: '0x787f13dEa48Db0897CbCDD985de77809D837F988' },
  { symbol: 'MSFTc', deskAsset: 'MSFTon', underlying: 'MSFT', mainnetFeed: '0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c' },
  { symbol: 'AMZNc', deskAsset: 'AMZNon', underlying: 'AMZN', mainnetFeed: '0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295' },
  { symbol: 'GOOGLc', deskAsset: 'GOOGLon', underlying: 'GOOGL', mainnetFeed: '0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2' },
  { symbol: 'METAc', deskAsset: 'METAon', underlying: 'META', mainnetFeed: '0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D' },
  { symbol: 'MSTRc', deskAsset: 'MSTRon', underlying: 'MSTR', mainnetFeed: '0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a' },
];
const BY_SYMBOL = new Map(BASE_STOCKS.map((s) => [s.symbol, s]));
export const baseStock = (symbol: string) => BY_SYMBOL.get(symbol) ?? null;
export const isBaseAsset = (symbol: string) => BY_SYMBOL.has(symbol) && !!DEPLOY.stocks[symbol];
export const baseToken = (symbol: string): Address | null => DEPLOY.stocks[symbol]?.token ?? null;
const SYMBOL_BY_TOKEN = new Map(Object.entries(DEPLOY.stocks).map(([s, t]) => [t.token.toLowerCase(), s]));
export const symbolOfToken = (token: string) => SYMBOL_BY_TOKEN.get(token.toLowerCase()) ?? null;

/** Base calls are addressed as `base-<position id>`; Solana calls by their position address. */
export const BASE_ID_PREFIX = 'base-';
export const baseCallId = (id: bigint | number) => `${BASE_ID_PREFIX}${id}`;
export const isBaseCallId = (id: string) => id.startsWith(BASE_ID_PREFIX);
export const isEvmAddress = (s: string | null | undefined): s is Address => !!s && /^0x[0-9a-fA-F]{40}$/.test(s);

/* ---------------------------------------------------------------- clients */

export const sepolia = createPublicClient({ chain: baseSepolia, transport: http(BASE_RPC), batch: { multicall: true } });
const mainnet = createPublicClient({ chain: base, transport: http(BASE_MAINNET_RPC), batch: { multicall: true } });

export function walletFor(account: LocalAccount) {
  return createWalletClient({ account, chain: baseSepolia, transport: http(BASE_RPC) });
}

/* ------------------------------------------------------------------- ABIs */

const FEED_ABI = [
  {
    type: 'function',
    name: 'latestRoundData',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      { name: 'roundId', type: 'uint80' },
      { name: 'answer', type: 'int256' },
      { name: 'startedAt', type: 'uint256' },
      { name: 'updatedAt', type: 'uint256' },
      { name: 'answeredInRound', type: 'uint80' },
    ],
  },
] as const;

const ERC20_ABI = [
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'allowance', stateMutability: 'view', inputs: [{ type: 'address' }, { type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'approve', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [{ type: 'bool' }] },
] as const;

const QUOTE_COMPONENTS = [
  { name: 'user', type: 'address' },
  { name: 'maker', type: 'address' },
  { name: 'asset', type: 'address' },
  { name: 'product', type: 'uint8' },
  { name: 'amount', type: 'uint256' },
  { name: 'strike', type: 'uint256' },
  { name: 'premium', type: 'uint256' },
  { name: 'expiry', type: 'uint64' },
  { name: 'validUntil', type: 'uint64' },
  { name: 'nonce', type: 'uint256' },
] as const;
const POSITION_COMPONENTS = [
  { name: 'user', type: 'address' },
  { name: 'maker', type: 'address' },
  { name: 'asset', type: 'address' },
  { name: 'product', type: 'uint8' },
  { name: 'state', type: 'uint8' },
  { name: 'exercised', type: 'bool' },
  { name: 'expiry', type: 'uint64' },
  { name: 'openedAt', type: 'uint64' },
  { name: 'amount', type: 'uint256' },
  { name: 'strike', type: 'uint256' },
  { name: 'premium', type: 'uint256' },
  { name: 'notional', type: 'uint256' },
  { name: 'settlePrice', type: 'uint256' },
] as const;
const PAYTIENCE_ABI = [
  // the contract's errors, so a revert reads as e.g. BadQuote("quote expired") and friendly() can match it
  { type: 'error', name: 'BadQuote', inputs: [{ name: 'why', type: 'string' }] },
  { type: 'error', name: 'NotSettleable', inputs: [{ name: 'why', type: 'string' }] },
  { type: 'error', name: 'UnknownAsset', inputs: [] },
  { type: 'error', name: 'NotOwner', inputs: [] },
  {
    type: 'function',
    name: 'open',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'q', type: 'tuple', components: QUOTE_COMPONENTS },
      { name: 'makerSig', type: 'bytes' },
    ],
    outputs: [{ type: 'uint256' }],
  },
  { type: 'function', name: 'positionCount', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'getPosition', stateMutability: 'view', inputs: [{ name: 'id', type: 'uint256' }], outputs: [{ type: 'tuple', components: POSITION_COMPONENTS }] },
  {
    type: 'event',
    name: 'Opened',
    inputs: [
      { name: 'id', type: 'uint256', indexed: true },
      { name: 'user', type: 'address', indexed: true },
      { name: 'maker', type: 'address', indexed: true },
      { name: 'asset', type: 'address', indexed: false },
      { name: 'product', type: 'uint8', indexed: false },
      { name: 'amount', type: 'uint256', indexed: false },
      { name: 'strike', type: 'uint256', indexed: false },
      { name: 'premium', type: 'uint256', indexed: false },
      { name: 'expiry', type: 'uint64', indexed: false },
    ],
  },
] as const;

/* ------------------------------------------------------------------ reads */

/** Coinbase's NAV for each Base stock, from its Chainlink feed on Base mainnet. Missing on failure. */
export async function fetchBaseNavs(): Promise<Record<string, number>> {
  const res = await Promise.allSettled(BASE_STOCKS.map((s) => mainnet.readContract({ address: s.mainnetFeed, abi: FEED_ABI, functionName: 'latestRoundData' })));
  const out: Record<string, number> = {};
  res.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value[1] > 0n) out[BASE_STOCKS[i].symbol] = Number(r.value[1]) / 1e8;
  });
  return out;
}

export type BasePositionRow = {
  id: bigint;
  user: Address;
  maker: Address;
  asset: Address;
  /** 0 Sell High (a rise call), 1 Buy Low (a dip call). */
  product: number;
  /** 1 open, 2 settled. */
  state: number;
  exercised: boolean;
  expiry: number;
  openedAt: number;
  amount: bigint;
  strike: bigint;
  premium: bigint;
  notional: bigint;
  settlePrice: bigint;
};

/** Every position on the Base contract, oldest first. */
export async function fetchAllBasePositions(): Promise<BasePositionRow[]> {
  const count = Number(await sepolia.readContract({ address: DEPLOY.paytience, abi: PAYTIENCE_ABI, functionName: 'positionCount' }));
  const ids = Array.from({ length: count }, (_, i) => BigInt(i));
  const list = await Promise.all(ids.map((id) => sepolia.readContract({ address: DEPLOY.paytience, abi: PAYTIENCE_ABI, functionName: 'getPosition', args: [id] })));
  return list.map((p, i) => ({
    id: ids[i],
    user: p.user,
    maker: p.maker,
    asset: p.asset,
    product: p.product,
    state: p.state,
    exercised: p.exercised,
    expiry: Number(p.expiry),
    openedAt: Number(p.openedAt),
    amount: p.amount,
    strike: p.strike,
    premium: p.premium,
    notional: p.notional,
    settlePrice: p.settlePrice,
  }));
}

export type BaseBalances = { eth: number; /** Whole units, keyed by token address (test USDC and each stock). */ byToken: Record<string, number> };

export async function fetchBaseBalances(owner: Address): Promise<BaseBalances> {
  const tokens: [Address, number][] = [[DEPLOY.usdc, USDC_DECIMALS], ...Object.values(DEPLOY.stocks).map((s) => [s.token, STOCK_DECIMALS] as [Address, number])];
  const [wei, ...amounts] = await Promise.all([
    sepolia.getBalance({ address: owner }),
    ...tokens.map(([t]) => sepolia.readContract({ address: t, abi: ERC20_ABI, functionName: 'balanceOf', args: [owner] })),
  ]);
  const byToken: Record<string, number> = {};
  tokens.forEach(([t, d], i) => {
    byToken[t] = Number(amounts[i]) / 10 ** d;
  });
  return { eth: Number(wei) / 1e18, byToken };
}

/* --------------------------------------------------------- quote signer */

export type BaseQuote = {
  user: Address;
  maker: Address;
  asset: Address;
  product: number;
  amount: bigint;
  strike: bigint;
  premium: bigint;
  expiry: bigint;
  validUntil: bigint;
  nonce: bigint;
};
export type SignedBaseQuote = { quote: BaseQuote; signature: Hex; spot: number; yieldPct: number };

/**
 * POST to app.paytience.app as text/plain: a JSON content type makes browsers send a CORS preflight,
 * which those functions don't answer. They parse the body the same either way.
 */
async function post<T>(path: string, body: unknown, timeoutMs = 20000): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`${BASE_API_URL}${path}`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body), signal: ctl.signal });
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    if (!r.ok || !j) throw new Error(j?.error ?? `HTTP ${r.status}`);
    return j as T;
  } catch (e) {
    if (ctl.signal.aborted) throw new Error('timeout');
    if (e instanceof TypeError) throw new Error('network');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

type WireQuote = Omit<BaseQuote, 'amount' | 'strike' | 'premium' | 'expiry' | 'validUntil' | 'nonce'> & {
  amount: string;
  strike: string;
  premium: string;
  expiry: number;
  validUntil: number;
  nonce: string;
};

export async function requestBaseQuote(req: { user: Address; symbol: string; product: 0 | 1; amount: bigint; strike: bigint; expiry: number; yieldPct: number }): Promise<SignedBaseQuote> {
  const j = await post<{ quote: WireQuote; signature: Hex; spot: number; yieldPct: number }>('/api/base/quote', {
    ...req,
    amount: req.amount.toString(),
    strike: req.strike.toString(),
  });
  const q = j.quote;
  return {
    quote: {
      ...q,
      amount: BigInt(q.amount),
      strike: BigInt(q.strike),
      premium: BigInt(q.premium),
      expiry: BigInt(q.expiry),
      validUntil: BigInt(q.validUntil),
      nonce: BigInt(q.nonce),
    },
    signature: j.signature,
    spot: j.spot,
    yieldPct: j.yieldPct,
  };
}

/** 10,000 test USDC, about $1,000 of the stock, and a little Sepolia ETH for gas when the wallet is low. */
export const requestBaseFaucet = (user: Address, symbol: string) =>
  post<{ hashes: Hex[]; eth: boolean; usdc: number; stock: number }>('/api/base/faucet', { user, symbol }, 60000);

const quoteTypedData = (q: BaseQuote) =>
  ({
    domain: { name: 'PAYtience', version: '1', chainId: DEPLOY.chainId, verifyingContract: DEPLOY.paytience },
    types: { Quote: [...QUOTE_COMPONENTS] },
    primaryType: 'Quote',
    message: q,
  }) as const;

/* ------------------------------------------------------- maker's key */

const knownKeys = new Map<string, Hex>([[DEPLOY.operator.toLowerCase(), DEPLOY.operatorPublicKey]]);

/**
 * The public key (65-byte uncompressed, 0x04…) that signed this quote, checked to be the quote's maker.
 * Concordium's key registry is keyed by public key, while a quote only names the maker's address.
 */
export async function quoteSignerKey(signed: SignedBaseQuote): Promise<Hex> {
  const key = await recoverPublicKey({ hash: hashTypedData(quoteTypedData(signed.quote)), signature: signed.signature });
  if (!isAddressEqual(publicKeyToAddress(key), signed.quote.maker)) throw new Error('The quote’s signature isn’t from its market maker.');
  knownKeys.set(signed.quote.maker.toLowerCase(), key);
  return key;
}

/** A maker's public key, if known (the deployment's operator, or recovered from a quote), checked against its address. */
export function makerPublicKey(address: string): Hex | null {
  const key = knownKeys.get(address.toLowerCase());
  return key && isEvmAddress(address) && isAddressEqual(publicKeyToAddress(key), address) ? key : null;
}

/* ------------------------------------------------------------------ open */

export type OpenStep = 'approve' | 'open' | 'confirm';

/**
 * Approve what the caller locks (the stock for a rise call, USDC for a dip call) if needed, then open
 * the signed quote. Returns the position id and the open transaction.
 */
export async function openBasePosition(account: LocalAccount, signed: SignedBaseQuote, onStep: (s: OpenStep) => void): Promise<{ id: bigint; hash: Hex }> {
  const q = signed.quote;
  const wallet = walletFor(account);
  const sellHigh = q.product === 0;
  const token = sellHigh ? q.asset : DEPLOY.usdc;
  const need = sellHigh ? q.amount : (q.amount * q.strike) / 10n ** BigInt(STOCK_DECIMALS);
  const allowance = await sepolia.readContract({ address: token, abi: ERC20_ABI, functionName: 'allowance', args: [account.address, DEPLOY.paytience] });
  if (allowance < need) {
    onStep('approve');
    const h = await wallet.writeContract({ address: token, abi: ERC20_ABI, functionName: 'approve', args: [DEPLOY.paytience, need] });
    const r = await sepolia.waitForTransactionReceipt({ hash: h, timeout: 60_000 });
    if (r.status !== 'success') throw new Error('The approval failed on Base.');
  }
  onStep('open');
  const hash = await wallet.writeContract({ address: DEPLOY.paytience, abi: PAYTIENCE_ABI, functionName: 'open', args: [q, signed.signature] });
  onStep('confirm');
  const receipt = await sepolia.waitForTransactionReceipt({ hash, timeout: 60_000 });
  if (receipt.status !== 'success') throw new Error('Transaction failed on Base.');
  for (const log of receipt.logs) {
    if (!isAddressEqual(log.address, DEPLOY.paytience)) continue;
    try {
      const ev = decodeEventLog({ abi: PAYTIENCE_ABI, data: log.data, topics: log.topics });
      if (ev.eventName === 'Opened') return { id: ev.args.id, hash };
    } catch {
      // not ours
    }
  }
  throw new Error('Opened on Base, but the position id is missing from the receipt.');
}
