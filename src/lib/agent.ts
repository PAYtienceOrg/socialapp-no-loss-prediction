// Is a verified human accountable for the market maker that backs a call? One lookup per market maker
// (a Solana key, or a Base address),
// shared by every screen, refreshed at most every five minutes.
import { useEffect } from 'react';

import { AGENT_SOLANA_KEY, verifyAgent, type AgentTrust } from '@/live/concordium';

import { useFeed } from './feed';
import { createStore } from './store';

export type TrustEntry = { status: 'loading' } | { status: 'ready'; trust: AgentTrust; at: number } | { status: 'error'; error: string; at: number };

const trust = createStore<Record<string, TrustEntry>>({});
// named like a hook: the React Compiler reads a bare `trust.use()` as React's `use()`, which may be skipped
const useTrustStore = trust.use;
const TTL_MS = 5 * 60_000;
const inflight = new Map<string, Promise<void>>();

export function loadAgentTrust(pubkey: string, force = false): Promise<void> {
  const cur = trust.get()[pubkey];
  // a failed lookup (rate limit, offline) is retried on the next screen, not kept for five minutes
  if (!force && cur?.status === 'ready' && Date.now() - cur.at < TTL_MS) return Promise.resolve();
  let p = inflight.get(pubkey);
  if (p) return p;
  if (!cur || cur.status !== 'ready') trust.set({ [pubkey]: { status: 'loading' } });
  p = verifyAgent(pubkey)
    .then((t) => trust.set({ [pubkey]: { status: 'ready', trust: t, at: Date.now() } }))
    .catch((e) => trust.set({ [pubkey]: { status: 'error', error: e instanceof Error ? e.message : String(e), at: Date.now() } }))
    .finally(() => inflight.delete(pubkey));
  inflight.set(pubkey, p);
  return p;
}

/**
 * The gate: Called It only sends a call that a verified market maker will co-sign. On by default;
 * EXPO_PUBLIC_CCD_REQUIRE_VERIFIED=false turns it off (local testing against an unregistered desk).
 */
export const AGENT_GATE = process.env.EXPO_PUBLIC_CCD_REQUIRE_VERIFIED !== 'false';

export const NOT_VERIFIED_MSG = 'This market maker isn’t verified on Concordium, so Called It won’t send this call. Nothing was taken.';
const UNREACHABLE_MSG = 'Couldn’t reach Concordium to check the market maker, so nothing was sent. Try again in a moment.';

/**
 * Throws unless `pubkey` (the co-signer named in the firm quote) is verified right now. Fails closed:
 * if Concordium can't be reached, the call isn't sent.
 */
export async function requireVerifiedAgent(pubkey: string): Promise<void> {
  if (!AGENT_GATE) return;
  await loadAgentTrust(pubkey);
  const e = trust.get()[pubkey];
  if (e?.status === 'ready' && e.trust.state === 'verified') return;
  throw new Error(e?.status === 'error' ? UNREACHABLE_MSG : NOT_VERIFIED_MSG);
}

/** For the hold button: may this market maker co-sign a call right now? */
export function useAgentGate(pubkey?: string | null): { allowed: boolean; checking: boolean } {
  const { entry } = useAgentTrust(pubkey);
  if (!AGENT_GATE) return { allowed: true, checking: false };
  const checking = !entry || entry.status === 'loading';
  return { allowed: entry?.status === 'ready' && entry.trust.state === 'verified', checking };
}

/** The Solana key of the market maker agent: the configured one, else the one the desk reports. */
export function useAgentKey(): string | null {
  const { health } = useFeed();
  return AGENT_SOLANA_KEY || health?.mm_pubkey || null;
}

/** Trust for `pubkey` (a call's market maker, or a quote's), or for the desk's market maker. */
export function useAgentTrust(pubkey?: string | null): { pubkey: string | null; entry: TrustEntry | null } {
  const fallback = useAgentKey();
  const key = pubkey || fallback;
  const all = useTrustStore();
  useEffect(() => {
    if (key) void loadAgentTrust(key);
  }, [key]);
  return { pubkey: key, entry: key ? (all[key] ?? { status: 'loading' }) : null };
}
