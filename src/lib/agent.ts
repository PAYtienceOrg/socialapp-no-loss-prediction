// Is a verified human accountable for the market maker that co-signs a call? One lookup per Solana key,
// shared by every screen, refreshed at most every five minutes.
import { useEffect } from 'react';

import { AGENT_SOLANA_KEY, verifySolanaAgent, type AgentTrust } from '@/live/concordium';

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
  p = verifySolanaAgent(pubkey)
    .then((t) => trust.set({ [pubkey]: { status: 'ready', trust: t, at: Date.now() } }))
    .catch((e) => trust.set({ [pubkey]: { status: 'error', error: e instanceof Error ? e.message : String(e), at: Date.now() } }))
    .finally(() => inflight.delete(pubkey));
  inflight.set(pubkey, p);
  return p;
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
