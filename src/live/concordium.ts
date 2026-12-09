/**
 * Concordium Agent Registry: who stands behind the market maker that co-signs every call.
 *
 * Every call in Called It is co-signed and broadcast by the PAYtience market maker, an automated agent
 * with a Solana key (`mm_pubkey` in the desk's /health and in each quote). Its owner registers that
 * agent in Concordium's CIS-8004 Agent Registry and links the Solana key to it through the CIS-8
 * external key registry (the Solana key signs a canonical message, and the contract checks the
 * signature on chain). The app then looks the agent up from the Solana key alone:
 *
 *   Solana key ──CIS-8──▶ Concordium account ──CIS-8004──▶ agent NFT + Agent Card ──▶ badge check
 *
 * Every Concordium account is opened from an identity checked by an identity provider, so an Active
 * agent with a valid badge means a verified human is accountable for the key that co-signs the trade,
 * while zero-knowledge proofs keep that person's details private.
 *
 * Reads only: the hosted Agent Registry service (REST + MCP, open CORS, no keys). Nothing here signs.
 */
import { PublicKey } from '@solana/web3.js';
import { Buffer } from 'buffer';

export type CcdNetwork = 'testnet' | 'mainnet';

export const CCD_NETWORK: CcdNetwork = process.env.EXPO_PUBLIC_CCD_NETWORK === 'mainnet' ? 'mainnet' : 'testnet';
export const REGISTRY_URL: string = (process.env.EXPO_PUBLIC_CCD_REGISTRY_URL || 'https://agent-registry-mcp.concordium.com').replace(/\/+$/, '');

/** CIS-8 contract on each network (from the registry's `contract_info`). */
const CIS8: Record<CcdNetwork, { index: number; subindex: number }> = {
  testnet: { index: 12801, subindex: 0 },
  mainnet: { index: 10081, subindex: 0 },
};
/** CIS-8004 Agent Registry contract on each network. */
export const CIS8004: Record<CcdNetwork, { index: number; subindex: number }> = {
  testnet: { index: 12802, subindex: 0 },
  mainnet: { index: 10082, subindex: 0 },
};

/**
 * CAIP-2 id of the Solana cluster the market maker's key lives on. Called It runs on Solana devnet.
 * Must match what `scripts/concordium/registry.mjs link-solana` registered.
 */
export const SOLANA_NAMESPACE = process.env.EXPO_PUBLIC_CCD_SOLANA_NAMESPACE || 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';

/**
 * Optional: the Solana key of the agent to show. Leave unset to use the market maker that the desk
 * reports (`mm_pubkey`), which is the key that co-signs every call.
 */
export const AGENT_SOLANA_KEY: string = process.env.EXPO_PUBLIC_CCD_AGENT_SOLANA_KEY || '';

const EXPLORER = `https://ccdexplorer.io/${CCD_NETWORK}`;
export const ccdExplorer = {
  account: (a: string) => `${EXPLORER}/account/${a}`,
  registry: () => `${EXPLORER}/instance/${CIS8004[CCD_NETWORK].index}/${CIS8004[CCD_NETWORK].subindex}`,
  keyRegistry: () => `${EXPLORER}/instance/${CIS8[CCD_NETWORK].index}/${CIS8[CCD_NETWORK].subindex}`,
};
export const badgeCheckUrl = (tokenAddress: string) => `${REGISTRY_URL}/v1/check-badge/${tokenAddress}`;

/* ----------------------------------------------------------------- wire types */

type ExternalKey = { namespace: string; key_type: string; public_key_hex: string };

/** CIS-8 registration: which Concordium account proved control of an external key. */
export type KeyRegistration = {
  owner: string;
  external_key: ExternalKey;
  proof_scheme?: string;
  status: 'Active' | 'Revoked' | string;
  last_updated?: string;
};

/** CIS-8004 agent record. */
export type AgentRecord = {
  token_address: string;
  token_id: string;
  owner_account: string;
  agent_uri?: string | null;
  metadata_hash_hex?: string | null;
  external_reference?: { kind: string; key?: ExternalKey } | null;
  agent_wallet?: string | null;
  status: 'Active' | 'Revoked' | string;
  registered_at?: string;
};

/** GET /v1/check-badge/{token_address}. */
export type BadgeCheck = {
  token_id: number;
  token_address: string;
  agent_uri?: string;
  card_sha256?: string;
  on_chain?: { owner_account: string; status: string; agent_uri?: string; metadata_hash_hex?: string };
  checks: Record<string, boolean>;
  badge_valid: boolean;
  issues: unknown[];
  network?: string;
};

/** The Agent Card the registry pins by SHA-256 (A2A format with the Concordium badge extension). */
export type AgentCard = {
  name?: string;
  description?: string;
  url?: string;
  version?: string;
  provider?: { organization?: string; url?: string };
  skills?: { id: string; name: string; description?: string }[];
};

/* ---------------------------------------------------------------- requests */

async function getJson<T>(url: string, init?: RequestInit, timeoutMs = 10000): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal });
    if (!res.ok) throw new Error(`Concordium registry: HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

let rpcId = 0;
/** One tool call on the hosted Agent Registry MCP server (JSON-RPC 2.0). Tools answer with JSON text. */
async function mcp<T>(name: string, args: Record<string, unknown>): Promise<T | null> {
  const rpc = await getJson<{ result?: { content?: { text?: string }[]; isError?: boolean }; error?: { message: string } }>(`${REGISTRY_URL}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: { network: CCD_NETWORK, ...args } } }),
  });
  if (rpc.error) throw new Error(`Concordium registry: ${rpc.error.message}`);
  const text = rpc.result?.content?.[0]?.text;
  if (rpc.result?.isError) throw new Error(`Concordium registry: ${text ?? name + ' failed'}`);
  if (!text || text === 'null') return null;
  return JSON.parse(text) as T;
}

export const solanaKey = (pubkey: string): ExternalKey => ({
  namespace: SOLANA_NAMESPACE,
  key_type: 'ed25519',
  public_key_hex: Buffer.from(new PublicKey(pubkey).toBytes()).toString('hex'),
});

/** CIS-8: the Concordium account that proved it controls this Solana key, or null. */
export const ownerOfSolanaKey = (pubkey: string) => mcp<KeyRegistration>('owner_of_key', { external_key: solanaKey(pubkey) });

/** CIS-8004: the agent whose external reference is this Solana key, or null. */
export const agentBySolanaKey = (pubkey: string) =>
  mcp<AgentRecord>('agent_by_external_reference', {
    external_reference: { contract_address: CIS8[CCD_NETWORK], kind: 'Cis8', key: solanaKey(pubkey) },
  });

export const checkBadge = (tokenAddress: string) => getJson<BadgeCheck>(badgeCheckUrl(tokenAddress));

export async function fetchAgentCard(uri: string): Promise<AgentCard | null> {
  try {
    return await getJson<AgentCard>(uri, undefined, 8000);
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ verdict */

export type TrustCheck = { key: string; label: string; ok: boolean };

export type AgentTrust =
  | { state: 'verified' | 'invalid'; solanaKey: string; agent: AgentRecord; key: KeyRegistration; badge: BadgeCheck; card: AgentCard | null; checks: TrustCheck[] }
  | { state: 'unregistered'; solanaKey: string; key: KeyRegistration | null };

/**
 * The full chain of trust for one Solana key: CIS-8 binding, CIS-8004 agent, and badge check.
 * `verified` only when every link holds and they all name the same Concordium account.
 */
export async function verifySolanaAgent(pubkey: string): Promise<AgentTrust> {
  const [key, agent] = await Promise.all([ownerOfSolanaKey(pubkey), agentBySolanaKey(pubkey)]);
  if (!agent || !key) return { state: 'unregistered', solanaKey: pubkey, key };

  const [badge, card] = await Promise.all([checkBadge(agent.token_address), agent.agent_uri ? fetchAgentCard(agent.agent_uri) : Promise.resolve(null)]);
  const owner = agent.owner_account;
  const checks: TrustCheck[] = [
    { key: 'key', label: 'Solana key proven by a Concordium account (CIS-8)', ok: key.status === 'Active' },
    { key: 'agent', label: 'Agent registered and active (CIS-8004)', ok: agent.status === 'Active' },
    { key: 'owner', label: 'Same owner on the key, the agent and the badge', ok: key.owner === owner && badge.on_chain?.owner_account === owner },
    { key: 'card', label: 'Agent Card matches the hash pinned on chain', ok: !!badge.checks?.hash_matches_on_chain },
    { key: 'badge', label: 'Verified by Concordium badge is valid', ok: badge.badge_valid },
  ];
  return { state: checks.every((c) => c.ok) ? 'verified' : 'invalid', solanaKey: pubkey, agent, key, badge, card, checks };
}
