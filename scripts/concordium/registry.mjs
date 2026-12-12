#!/usr/bin/env node
/**
 * Register Called It's market maker agents on Concordium and link their keys: the Solana key that
 * co-signs Solana calls, and (CHAIN=base) the EVM key that signs Base quotes. Each key gets its own
 * agent NFT under the same Concordium account, since an agent points at one external key.
 *
 * The hosted Agent Registry MCP server builds each sign-ready payload (it holds no keys); this script
 * signs it with your Concordium testnet account and sends it to a Concordium node.
 *
 *   node scripts/concordium/registry.mjs status
 *   node scripts/concordium/registry.mjs register          # mint the agent NFT (CIS-8004)
 *   node scripts/concordium/registry.mjs link-solana       # prove the Solana key belongs to your account (CIS-8)
 *   node scripts/concordium/registry.mjs set-reference     # point the agent at that Solana key
 *   node scripts/concordium/registry.mjs card              # write public/agent-card.json (with the badge)
 *   node scripts/concordium/registry.mjs set-uri           # pin the card's URL + SHA-256 on chain
 *   node scripts/concordium/registry.mjs anchor <solana tx signature>...   # accountability log (RegisterData)
 *
 * Base (the market maker's EVM key on Base Sepolia), the same steps with CHAIN=base:
 *   CHAIN=base node scripts/concordium/registry.mjs register | card | set-uri | set-reference | status
 *   CHAIN=base node scripts/concordium/registry.mjs link-base    # prove the EVM key belongs to your account (CIS-8)
 *
 * Keys (never committed; `.secrets/` is git-ignored):
 *   CCD_WALLET_FILE  Concordium wallet export (browser wallet: Settings → Export private key)
 *                    default .secrets/concordium-wallet.export
 *   SOLANA_KEYPAIR   the market maker's Solana keypair (solana-keygen JSON, 64 numbers)
 *                    default .secrets/agent-solana.json
 *   BASE_KEY_FILE    the Base market maker's private key (hex, the quote signer's OPERATOR_KEY)
 *                    default .secrets/agent-base.key; only link-base needs it
 * Options:
 *   CCD_NETWORK      testnet (default) | mainnet
 *   AGENT_URI        where the card is served, default the card in this repo on GitHub (raw.githubusercontent.com)
 *   AGENT_TOKEN_ID   the agent's token id; default: the newest agent your account owns
 *   SOLANA_NAMESPACE CAIP-2 id of the Solana cluster, default Solana devnet
 *   CHAIN            solana (default) | base
 */
import { createHash, createPrivateKey, createPublicKey, sign as edSign } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  AccountAddress,
  AccountTransactionType,
  buildAccountSigner,
  CcdAmount,
  ContractAddress,
  DataBlob,
  Energy,
  Parameter,
  parseWallet,
  ReceiveName,
  signTransaction,
  TransactionExpiry,
  TransactionHash,
} from '@concordium/web-sdk';
import { ConcordiumGRPCNodeClient, credentials } from '@concordium/web-sdk/nodejs';
import bs58 from 'bs58';
import { privateKeyToAccount, publicKeyToAddress } from 'viem/accounts';

const ROOT = resolve(import.meta.dirname, '../..');
const CHAIN = process.env.CHAIN === 'base' ? 'base' : 'solana';
const NETWORK = process.env.CCD_NETWORK === 'mainnet' ? 'mainnet' : 'testnet';
const NODE = NETWORK === 'mainnet' ? 'grpc.mainnet.concordium.software' : 'grpc.testnet.concordium.com';
const MCP_URL = process.env.CCD_REGISTRY_URL || 'https://agent-registry-mcp.concordium.com/mcp';
// Served from the public repo; the SHA-256 pinned on chain makes the content tamper-evident.
const CARD_FILE = CHAIN === 'base' ? 'agent-card-base.json' : 'agent-card.json';
const AGENT_URI = process.env.AGENT_URI || `https://raw.githubusercontent.com/PAYtienceOrg/socialapp-no-loss-prediction/concordium-trusted-agent/public/${CARD_FILE}`;
const CARD_PATH = resolve(ROOT, 'public', CARD_FILE);
// Base Sepolia, where the PaytienceBase contract and its quote signer live. Must match BASE_NAMESPACE in src/live/base.ts.
const BASE_DEPLOYMENT = JSON.parse(readFileSync(resolve(ROOT, 'src/data/base-sepolia.json'), 'utf8'));
const BASE_NAMESPACE = process.env.BASE_NAMESPACE || `eip155:${BASE_DEPLOYMENT.chainId}`;
// Solana devnet's CAIP-2 id. Must match SOLANA_NAMESPACE in src/live/concordium.ts.
const SOLANA_NAMESPACE = process.env.SOLANA_NAMESPACE || 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';
const EXPLORER = `https://ccdexplorer.io/${NETWORK}`;
const DESK_URL = (process.env.DESK_URL || 'https://api.paytience.app').replace(/\/+$/, '');

/* ------------------------------------------------------------------ keys */

function concordiumWallet() {
  const file = resolve(ROOT, process.env.CCD_WALLET_FILE || '.secrets/concordium-wallet.export');
  let wallet;
  try {
    wallet = parseWallet(readFileSync(file, 'utf8'));
  } catch (e) {
    fail(`Can't read the Concordium wallet export at ${file}.\nExport it from the Concordium browser wallet (testnet account → Export private key) and save it there.\n${e.message}`);
  }
  return { sender: AccountAddress.fromBase58(wallet.value.address), signer: buildAccountSigner(wallet) };
}

function solanaKeypair() {
  const file = resolve(ROOT, process.env.SOLANA_KEYPAIR || '.secrets/agent-solana.json');
  let bytes;
  try {
    // solana-keygen JSON (64 numbers), or the base58 secret key many backends keep in an env var
    const raw = readFileSync(file, 'utf8').trim();
    bytes = raw.startsWith('[') ? Uint8Array.from(JSON.parse(raw)) : Uint8Array.from(bs58.decode(raw));
  } catch (e) {
    fail(`Can't read the Solana keypair at ${file} (solana-keygen JSON, or a base58 secret key).\n${e.message}`);
  }
  if (bytes.length !== 64) fail('The Solana keypair must be 64 bytes (seed + public key).');
  const seed = bytes.subarray(0, 32);
  const pub = bytes.subarray(32);
  // ed25519 private key from the raw 32-byte seed, as PKCS#8 DER
  const der = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(seed)]);
  const key = createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
  const derived = createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32);
  if (!Buffer.from(derived).equals(Buffer.from(pub))) fail('The Solana keypair is inconsistent: its public half does not match its secret.');
  return {
    base58: bs58.encode(pub),
    hex: Buffer.from(pub).toString('hex'),
    sign: (msg) => edSign(null, msg, key),
  };
}

/**
 * The agent's Solana public key, for commands that don't sign with it: from the keypair file if it
 * exists, else SOLANA_PUBKEY, else the market maker the desk reports (`mm_pubkey` on /health).
 */
async function solanaPublic() {
  const file = resolve(ROOT, process.env.SOLANA_KEYPAIR || '.secrets/agent-solana.json');
  if (existsSync(file)) return solanaKeypair();
  let base58 = process.env.SOLANA_PUBKEY;
  if (!base58) {
    const health = await fetch(`${DESK_URL}/health`).then((r) => r.json());
    base58 = health.mm_pubkey;
    if (!base58) fail('The desk did not report mm_pubkey; set SOLANA_PUBKEY.');
  }
  const pub = bs58.decode(base58);
  if (pub.length !== 32) fail(`Not a Solana public key: ${base58}`);
  return { base58, hex: Buffer.from(pub).toString('hex'), sign: null };
}

const solanaExternalKey = (sol) => ({ namespace: SOLANA_NAMESPACE, key_type: 'ed25519', public_key_hex: sol.hex });

/**
 * The Base market maker's key. With the private key file it can sign (link-base); otherwise the public key
 * comes from the deployment file, checked against the operator address there.
 */
function baseKey({ needSecret = false } = {}) {
  const file = resolve(ROOT, process.env.BASE_KEY_FILE || '.secrets/agent-base.key');
  if (existsSync(file)) {
    const raw = readFileSync(file, 'utf8').trim();
    const hex = raw.startsWith('0x') ? raw : `0x${raw}`;
    if (!/^0x[0-9a-fA-F]{64}$/.test(hex)) fail(`${file} must hold a 32-byte hex private key.`);
    const account = privateKeyToAccount(hex);
    if (account.address.toLowerCase() !== BASE_DEPLOYMENT.operator.toLowerCase())
      fail(`That key is for ${account.address}, but the Base quote signer is ${BASE_DEPLOYMENT.operator} (src/data/base-sepolia.json).`);
    return { address: account.address, publicKey: account.publicKey, account };
  }
  if (needSecret) fail(`link-base needs the Base market maker's private key in ${file} (the quote signer's OPERATOR_KEY).`);
  const publicKey = BASE_DEPLOYMENT.operatorPublicKey;
  if (publicKeyToAddress(publicKey).toLowerCase() !== BASE_DEPLOYMENT.operator.toLowerCase()) fail('operatorPublicKey in src/data/base-sepolia.json does not match operator.');
  return { address: BASE_DEPLOYMENT.operator, publicKey, account: null };
}
/** 65-byte uncompressed secp256k1 (04…), as CIS-8 stores it. Must match baseKey() in src/live/concordium.ts. */
const baseExternalKey = (b) => ({ namespace: BASE_NAMESPACE, key_type: 'secp256k1-uncompressed', public_key_hex: b.publicKey.replace(/^0x/, '').toLowerCase() });

/** This run's chain: its external key, and how to name it. */
async function chainKey() {
  if (CHAIN === 'base') {
    const b = baseKey();
    return { label: 'Base', display: b.address, key: baseExternalKey(b), canSign: !!b.account };
  }
  const sol = await solanaPublic();
  return { label: 'Solana', display: sol.base58, key: solanaExternalKey(sol), canSign: !!sol.sign };
}

/* ----------------------------------------------------------------- MCP */

let rpcId = 0;
async function mcp(name, args = {}) {
  const res = await fetch(MCP_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: { network: NETWORK, ...args } } }),
  });
  if (!res.ok) fail(`Agent Registry MCP: HTTP ${res.status} on ${name}`);
  const rpc = await res.json();
  if (rpc.error) fail(`Agent Registry MCP ${name}: ${rpc.error.message}`);
  const text = rpc.result?.content?.[0]?.text;
  if (rpc.result?.isError) fail(`Agent Registry MCP ${name}: ${text}`);
  return !text || text === 'null' ? null : JSON.parse(text);
}

/* -------------------------------------------------------------- submit */

function client() {
  return new ConcordiumGRPCNodeClient(NODE, 20000, credentials.createSsl(), { timeout: 15000 });
}

async function send(grpc, wallet, type, payload) {
  const { nonce } = await grpc.getNextAccountNonce(wallet.sender);
  const tx = { type, header: { sender: wallet.sender, nonce, expiry: TransactionExpiry.futureMinutes(10) }, payload };
  const signature = await signTransaction(tx, wallet.signer);
  const hash = await grpc.sendAccountTransaction(tx, signature);
  const hex = TransactionHash.toHexString(hash);
  console.log(`  sent ${hex}\n  waiting for finalization…`);
  const { summary } = await grpc.waitForTransactionFinalization(hash, 120_000);
  if (summary.transactionType === 'failed' || summary.rejectReason) fail(`Rejected on chain: ${JSON.stringify(summary.rejectReason ?? summary, jsonBig)}`);
  console.log(`  finalized ✓  ${EXPLORER}/transaction/${hex}`);
  return hex;
}

/** Send a sign-ready contract update built by the MCP server. */
function sendBuilt(grpc, wallet, built) {
  if (built.sender && built.sender !== wallet.sender.address) fail(`Payload is for ${built.sender}, but the wallet is ${wallet.sender.address}.`);
  console.log(`  ${built.receive_name} on <${built.contract_address.index},${built.contract_address.subindex}>`);
  return send(grpc, wallet, AccountTransactionType.Update, {
    amount: CcdAmount.zero(),
    address: ContractAddress.create(built.contract_address.index, built.contract_address.subindex),
    receiveName: ReceiveName.fromString(built.receive_name),
    message: Parameter.fromHexString(built.parameter_hex),
    maxContractExecutionEnergy: Energy.create(built.suggested_energy ?? 30000),
  });
}

const agentByKey = (key) => mcp('agent_by_external_reference', { external_reference: { contract_address: CIS8(), kind: 'Cis8', key } });

/**
 * This chain's agent: AGENT_TOKEN_ID, else the agent that already points at this chain's key, else the
 * newest active agent the account owns that doesn't point at the other chain's key.
 */
async function agentTokenId(owner) {
  if (process.env.AGENT_TOKEN_ID) return process.env.AGENT_TOKEN_ID;
  const own = await agentByKey((await chainKey()).key);
  if (own) return String(own.token_id);
  const other = CHAIN === 'base' ? await agentByKey(solanaExternalKey(await solanaPublic())) : await agentByKey(baseExternalKey(baseKey()));
  const r = await mcp('agents_by_owner', { owner_account: owner });
  const agents = (r?.agents ?? r ?? []).filter((a) => a.status === 'Active' && String(a.token_id) !== String(other?.token_id));
  if (!agents.length) fail(`No free active agent owned by ${owner} yet. Run \`register\` first (the indexer can take a minute), or set AGENT_TOKEN_ID.`);
  return String(agents.map((a) => Number(a.token_id)).sort((a, b) => b - a)[0]);
}

/* --------------------------------------------------------------- cards */

async function solanaCard(wallet, tokenId) {
  const sol = await solanaPublic();
  return {
    name: 'Called It market maker',
    description:
      'The PAYtience market maker behind Called It, a social prediction app on Solana. It quotes every dip and rise call, pays the upfront USDC reward, pays the fees, and co-signs and broadcasts each call on Solana. Its Solana key is linked to its accountable owner on Concordium.',
    agent_uri: AGENT_URI,
    owner_account: wallet.sender.address,
    token_id: tokenId,
    version: '1.0.0',
    provider: { organization: 'Called It', url: 'https://calledit-app.pages.dev' },
    skills: [
      { id: 'quote', name: 'Quote a call', description: 'Firm quotes (RFQ) for dip and rise calls, with the upfront USDC reward.', tags: ['solana', 'options', 'rfq'] },
      { id: 'cosign', name: 'Co-sign and broadcast', description: 'Pays fees and rent, co-signs open_position and broadcasts it on Solana.', tags: ['solana', 'sponsored-fees'] },
    ],
    external_reference: { kind: 'Cis8', namespace: SOLANA_NAMESPACE, identifier: sol.base58 },
    services: { quotes: 'https://api.paytience.app/board', health: 'https://api.paytience.app/health' },
  };
}

function baseCard(wallet, tokenId) {
  const b = baseKey();
  return {
    name: 'Called It market maker on Base',
    description:
      'The PAYtience market maker for Called It calls on Base: Coinbase tokenized stocks (TSLAc, NVDAc and more) on Base Sepolia. It signs an EIP-712 quote for every dip and rise call, and the PaytienceBase contract only opens a quote this key signed, paying the upfront USDC reward from it in the same transaction. Its Base key is linked to its accountable owner on Concordium.',
    agent_uri: AGENT_URI,
    owner_account: wallet.sender.address,
    token_id: tokenId,
    version: '1.0.0',
    provider: { organization: 'Called It', url: 'https://calledit-app.pages.dev' },
    skills: [
      { id: 'quote', name: 'Quote a call on Base', description: 'Signed EIP-712 quotes for dip and rise calls on Coinbase tokenized stocks, with the upfront USDC reward.', tags: ['base', 'options', 'eip-712', 'rwa'] },
      { id: 'back', name: 'Back the call', description: 'Locks the other side of each call in the PaytienceBase contract and pays the reward upfront.', tags: ['base', 'tokenized-stocks'] },
    ],
    external_reference: { kind: 'Cis8', namespace: BASE_NAMESPACE, identifier: b.address },
    services: { quotes: 'https://app.paytience.app/api/base/quote', contract: `https://sepolia.basescan.org/address/${BASE_DEPLOYMENT.paytience}` },
  };
}

/* ------------------------------------------------------------ commands */

const commands = {
  async status() {
    const net = await mcp('network_status');
    const height = net?.latest_block_height;
    console.log(`Concordium ${NETWORK}: ${height != null ? `finalized block ${height}` : JSON.stringify(net).slice(0, 160)}`);
    let wallet = null;
    try {
      wallet = concordiumWallet();
      console.log(`Account   ${wallet.sender.address}  ${EXPLORER}/account/${wallet.sender.address}`);
    } catch {
      /* no wallet yet */
    }
    const ck = await chainKey();
    {
      console.log(`${ck.label.padEnd(9)} ${ck.display}${ck.canSign ? '' : `  (public key only: link-${CHAIN} needs the private key)`}`);
      const reg = await mcp('owner_of_key', { external_key: ck.key });
      console.log(`CIS-8     ${reg ? `linked to ${reg.owner} (${reg.status})` : 'not linked'}`);
      const agent = await agentByKey(ck.key);
      if (agent) {
        console.log(`Agent     #${agent.token_id} ${agent.token_address} (${agent.status})  ${agent.agent_uri ?? 'no card'}`);
        const badge = await mcp('check_badge', { id: agent.token_address });
        console.log(`Badge     ${badge?.badge_valid ? 'valid ✓' : 'not valid'}${badge?.issues?.length ? `  issues: ${JSON.stringify(badge.issues)}` : ''}`);
      } else console.log(`Agent     no agent points at this ${ck.label} key yet`);
    }
  },

  async register() {
    const wallet = concordiumWallet();
    const built = await mcp('build_register', { sender: wallet.sender.address });
    await sendBuilt(client(), wallet, built);
    console.log(`\nNext: card, set-uri, link-${CHAIN}, then set-reference${CHAIN === 'base' ? ' (all with CHAIN=base)' : ''}. Your token id shows up once indexed.`);
  },

  async 'link-base'() {
    if (CHAIN !== 'base') fail('Run it as CHAIN=base … link-base.');
    const wallet = concordiumWallet();
    const b = baseKey({ needSecret: true });
    const key = baseExternalKey(b);
    const existing = await mcp('owner_of_key', { external_key: key });
    if (existing?.status === 'Active') {
      console.log(`Already linked to ${existing.owner}.`);
      return;
    }
    const canon = await mcp('build_cis8_canonical_bytes', {
      concordium_account: wallet.sender.address,
      external_namespace: BASE_NAMESPACE,
      external_key_namespace: BASE_NAMESPACE,
      external_key_type: key.key_type,
      external_public_key_hex: key.public_key_hex,
      proof_scheme: 'ethereum-personal-sign',
    });
    // ethereum-personal-sign: EIP-191 over the raw canonical bytes, 65-byte r || s || v
    const signature = (await b.account.signMessage({ message: { raw: `0x${canon.bytes_hex}` } })).replace(/^0x/, '');
    const built = await mcp('build_cis8_register', {
      external_key: key,
      proof: { scheme: 'ethereum-personal-sign', signature_hex: signature },
      metadata: [{ key: 'role', value: 'Called It market maker on Base (signs every Base quote)' }],
      sender: wallet.sender.address,
    });
    await sendBuilt(client(), wallet, built);
  },

  async 'link-solana'() {
    const wallet = concordiumWallet();
    const sol = solanaKeypair();
    const key = solanaExternalKey(sol);
    const existing = await mcp('owner_of_key', { external_key: key });
    if (existing?.status === 'Active') {
      console.log(`Already linked to ${existing.owner}.`);
      return;
    }
    const canon = await mcp('build_cis8_canonical_bytes', {
      concordium_account: wallet.sender.address,
      external_namespace: SOLANA_NAMESPACE,
      external_key_namespace: SOLANA_NAMESPACE,
      external_key_type: 'ed25519',
      external_public_key_hex: sol.hex,
      proof_scheme: 'solana-ed25519',
    });
    // solana-ed25519: plain ed25519 over the canonical bytes
    const signature = sol.sign(Buffer.from(canon.bytes_hex, 'hex')).toString('hex');
    const built = await mcp('build_cis8_register', {
      external_key: key,
      proof: { scheme: 'solana-ed25519', signature_hex: signature },
      metadata: [{ key: 'role', value: 'Called It market maker (co-signs every call)' }],
      sender: wallet.sender.address,
    });
    await sendBuilt(client(), wallet, built);
  },

  async 'set-reference'() {
    const wallet = concordiumWallet();
    const { key } = await chainKey();
    const tokenId = await agentTokenId(wallet.sender.address);
    const built = await mcp('build_set_external_reference', {
      token_id: tokenId,
      external_reference: { contract_address: CIS8(), kind: 'Cis8', key },
      sender: wallet.sender.address,
    });
    await sendBuilt(client(), wallet, built);
  },

  async card() {
    const wallet = concordiumWallet();
    const tokenId = await agentTokenId(wallet.sender.address);
    const r = await mcp('build_agent_card', CHAIN === 'base' ? baseCard(wallet, tokenId) : await solanaCard(wallet, tokenId));
    const json = typeof r.agent_card_json === 'string' ? r.agent_card_json : JSON.stringify(r.agent_card_json, null, 2);
    writeFileSync(CARD_PATH, json);
    const sha = createHash('sha256').update(readFileSync(CARD_PATH)).digest('hex');
    console.log(`Wrote public/${CARD_FILE}  sha256 ${sha}${r.metadata_hash_hex && r.metadata_hash_hex !== sha ? `  (registry says ${r.metadata_hash_hex})` : ''}`);
    console.log(`Badge ${r.token_address}\nNext: commit and push the card so it is live at ${AGENT_URI}, then run set-uri.`);
  },
  async 'set-uri'() {
    const wallet = concordiumWallet();
    const tokenId = await agentTokenId(wallet.sender.address);
    const local = readFileSync(CARD_PATH);
    const sha = createHash('sha256').update(local).digest('hex');
    const live = await fetch(AGENT_URI).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    const liveSha = live ? createHash('sha256').update(Buffer.from(live)).digest('hex') : null;
    if (liveSha !== sha) fail(`The card at ${AGENT_URI} doesn't match public/agent-card.json yet (${liveSha ?? 'not reachable'} vs ${sha}). Deploy first.`);
    const built = await mcp('build_set_agent_uri', { token_id: tokenId, agent_uri: AGENT_URI, metadata_hash_hex: sha, sender: wallet.sender.address });
    await sendBuilt(client(), wallet, built);
  },

  /** Accountability log: one RegisterData per Solana call, so each trade has a record on Concordium. */
  async anchor(...sigs) {
    if (!sigs.length) fail('Usage: anchor <solana tx signature> [more…]  (CHAIN=base: Base transaction hashes)');
    const wallet = concordiumWallet();
    const grpc = client();
    for (const sig of sigs) {
      const data = Buffer.from(`calledit:v1:${CHAIN === 'base' ? 'base-sepolia' : 'solana-devnet'}:${sig}`, 'utf8');
      if (data.length > 256) fail('RegisterData is limited to 256 bytes.');
      console.log(`anchor ${sig}`);
      await send(grpc, wallet, AccountTransactionType.RegisterData, { data: new DataBlob(data.buffer.slice(data.byteOffset, data.byteOffset + data.length)) });
    }
  },
};

function CIS8() {
  return NETWORK === 'mainnet' ? { index: 10081, subindex: 0 } : { index: 12801, subindex: 0 };
}
function jsonBig(_k, v) {
  return typeof v === 'bigint' ? v.toString() : v;
}
function fail(msg) {
  throw new Error(msg);
}

const [cmd, ...args] = process.argv.slice(2);
if (!commands[cmd]) {
  console.log(`Commands: ${Object.keys(commands).join(', ')}`);
  process.exit(cmd ? 1 : 0);
}
try {
  await commands[cmd](...args);
} catch (e) {
  console.error(`\n✗ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}
