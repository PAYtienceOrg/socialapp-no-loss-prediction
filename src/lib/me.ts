// The device wallet: a devnet keypair made on this phone or browser, plus its balances and test money.
import type { Keypair } from '@solana/web3.js';

import { friendly } from '@/live/api';
import { fetchBalances, type ChainBalances } from '@/live/chain';
import { api } from '@/live/client';
import { createWallet, loadWallet } from '@/live/wallet';

import { createStore, loadJson, saveJson } from './store';

type MeState = {
  loaded: boolean;
  address: string | null;
  balances: ChainBalances | null;
  /** Last faucet claim per token ('USDC' or an asset symbol), ms. */
  faucetAt: Record<string, number>;
};

const me = createStore<MeState>({ loaded: false, address: null, balances: null, faucetAt: {} });
export const useMe = me.use;
export const getMe = me.get;

const FAUCET_KEY = 'calledit:faucet-at:v1';
export const FAUCET_COOLDOWN_MS = 60 * 60_000;

let kp: Keypair | null = null;
let loading: Promise<void> | null = null;

/** Load an existing wallet, if this device has one. Never creates one. */
export function loadMe(): Promise<void> {
  loading ??= (async () => {
    const [w, faucetAt] = await Promise.all([loadWallet().catch(() => null), loadJson<Record<string, number>>(FAUCET_KEY, {})]);
    kp = w;
    me.set({ loaded: true, address: w?.publicKey.toBase58() ?? null, faucetAt });
    if (w) void refreshBalances();
  })();
  return loading;
}

/** The wallet, made on first use. */
export async function ensureWallet(): Promise<Keypair> {
  await loadMe();
  if (!kp) {
    kp = await createWallet();
    me.set({ address: kp.publicKey.toBase58(), balances: { sol: 0, byMint: {} } });
  }
  return kp;
}

export async function refreshBalances(): Promise<void> {
  const address = me.get().address;
  if (!address) return;
  try {
    me.set({ balances: await fetchBalances(address) });
  } catch {
    // keep the last balances; the next refresh tries again
  }
}

export function faucetWait(token: string): number {
  const last = me.get().faucetAt[token];
  return last ? Math.max(0, last + FAUCET_COOLDOWN_MS - Date.now()) : 0;
}

/** Test USDC (token 'USDC') or a listed asset's test token, plus a little devnet SOL. Takes up to ~30 s. */
export async function claimTestMoney(token: string): Promise<void> {
  const w = await ensureWallet();
  try {
    const res = await api.faucet(w.publicKey.toBase58(), token === 'USDC' ? undefined : token);
    if (!res || typeof res !== 'object' || !('pubkey' in res)) throw new Error('faucet failed');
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
