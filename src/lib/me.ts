// The device wallet: a devnet keypair made on this phone or browser, plus its balances and test money.
// A second key, for Base, is made on the first Base action; its balances join the same `byMint` map,
// keyed by token address (0x…), so screens read Solana and Base coins the same way.
import type { Keypair } from '@solana/web3.js';
import type { LocalAccount } from 'viem';

import { friendly } from '@/live/api';
import { fetchBalances, type ChainBalances } from '@/live/chain';
import { fetchBaseBalances, requestBaseFaucet, type BaseBalances } from '@/live/base';
import { api } from '@/live/client';
import { createEvmWallet, createWallet, loadEvmWallet, loadWallet } from '@/live/wallet';

import { createStore, loadJson, saveJson } from './store';

type MeState = {
  loaded: boolean;
  address: string | null;
  /** The Base wallet's address, once made. */
  evmAddress: string | null;
  /** Solana and Base together: `byMint` holds Solana mints and Base token addresses. */
  balances: ChainBalances | null;
  /** Sepolia ETH, for Base gas. */
  eth: number;
  /** Last faucet claim per token ('USDC', an asset symbol, or 'base:<symbol>'), ms. */
  faucetAt: Record<string, number>;
};

const me = createStore<MeState>({ loaded: false, address: null, evmAddress: null, balances: null, eth: 0, faucetAt: {} });
export const useMe = me.use;
export const getMe = me.get;

const FAUCET_KEY = 'calledit:faucet-at:v1';
export const FAUCET_COOLDOWN_MS = 60 * 60_000;

let kp: Keypair | null = null;
let evm: LocalAccount | null = null;
let loading: Promise<void> | null = null;
let solBal: ChainBalances | null = null;
let baseBal: BaseBalances | null = null;

function publishBalances() {
  if (!solBal && !baseBal) return;
  me.set({
    balances: { sol: solBal?.sol ?? 0, byMint: { ...(solBal?.byMint ?? {}), ...(baseBal?.byToken ?? {}) } },
    eth: baseBal?.eth ?? 0,
  });
}

/** Load an existing wallet, if this device has one. Never creates one. */
export function loadMe(): Promise<void> {
  loading ??= (async () => {
    const [w, e, faucetAt] = await Promise.all([loadWallet().catch(() => null), loadEvmWallet().catch(() => null), loadJson<Record<string, number>>(FAUCET_KEY, {})]);
    kp = w;
    evm = e;
    me.set({ loaded: true, address: w?.publicKey.toBase58() ?? null, evmAddress: e?.address ?? null, faucetAt });
    if (w || e) void refreshBalances();
  })();
  return loading;
}

/** The wallet, made on first use. */
export async function ensureWallet(): Promise<Keypair> {
  await loadMe();
  if (!kp) {
    kp = await createWallet();
    solBal = { sol: 0, byMint: {} };
    me.set({ address: kp.publicKey.toBase58() });
    publishBalances();
  }
  return kp;
}

/** The Base wallet, made on first use. */
export async function ensureEvmWallet(): Promise<LocalAccount> {
  await loadMe();
  if (!evm) {
    evm = await createEvmWallet();
    baseBal = { eth: 0, byToken: {} };
    me.set({ evmAddress: evm.address });
    publishBalances();
  }
  return evm;
}

export async function refreshBalances(): Promise<void> {
  const { address, evmAddress } = me.get();
  await Promise.all([
    address
      ? fetchBalances(address)
          .then((b) => (solBal = b))
          .catch(() => null) // keep the last balances; the next refresh tries again
      : null,
    evmAddress
      ? fetchBaseBalances(evmAddress as `0x${string}`)
          .then((b) => (baseBal = b))
          .catch(() => null)
      : null,
  ]);
  publishBalances();
}

export function faucetWait(token: string): number {
  const last = me.get().faucetAt[token];
  return last ? Math.max(0, last + FAUCET_COOLDOWN_MS - Date.now()) : 0;
}

/** The faucet key for a Base stock: one claim gives test USDC, the stock and gas on Base. */
export const baseFaucetToken = (symbol: string) => `base:${symbol}`;

/**
 * Test USDC (token 'USDC') or a listed asset's test token, plus a little devnet SOL. Takes up to ~30 s.
 * 'base:<symbol>' claims on Base instead: test USDC, about $1,000 of that stock, and Sepolia ETH for gas.
 */
export async function claimTestMoney(token: string): Promise<void> {
  try {
    if (token.startsWith('base:')) {
      const w = await ensureEvmWallet();
      await requestBaseFaucet(w.address, token.slice('base:'.length));
    } else {
      const w = await ensureWallet();
      const res = await api.faucet(w.publicKey.toBase58(), token === 'USDC' ? undefined : token);
      if (!res || typeof res !== 'object' || !('pubkey' in res)) throw new Error('faucet failed');
    }
  } catch (e) {
    throw new Error(friendly(e));
  }
  const faucetAt = { ...me.get().faucetAt, [token]: Date.now() };
  me.set({ faucetAt });
  void saveJson(FAUCET_KEY, faucetAt);
  await refreshBalances();
  setTimeout(() => void refreshBalances(), 4000);
}

export function signer(): Keypair | null {
  return kp;
}

/** Is this wallet (a call's user, or a caller page) one of this device's: the Solana one or the Base one? */
export function isMine(wallet: string | null | undefined, m: Pick<MeState, 'address' | 'evmAddress'>): boolean {
  if (!wallet) return false;
  return wallet === m.address || (!!m.evmAddress && wallet.toLowerCase() === m.evmAddress.toLowerCase());
}

export function evmSigner(): LocalAccount | null {
  return evm;
}
