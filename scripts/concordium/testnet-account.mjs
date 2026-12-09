#!/usr/bin/env node
/**
 * TESTNET ONLY: make a Concordium testnet account without the browser wallet, for scripts/concordium.
 *
 *   node scripts/concordium/testnet-account.mjs
 *
 * 1. a seed phrase in .secrets/concordium-seed.txt (git-ignored)
 * 2. an identity from the "Test IDP (Personal)" identity provider: fictional, no personal data
 * 3. one account from that identity, deployed on testnet
 * 4. test CCD from the testnet faucet
 * 5. .secrets/concordium-wallet.export, in the same format as the browser wallet's key export
 *
 * Each step is skipped if its output already exists, so it is safe to run again. On mainnet the owner
 * opens the account with Concordium ID instead (see docs/CONCORDIUM.md).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import * as sdk from '@concordium/web-sdk';
import { ConcordiumGRPCNodeClient, credentials } from '@concordium/web-sdk/nodejs';
import { generateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';

const ROOT = resolve(import.meta.dirname, '../..');
const DIR = resolve(ROOT, '.secrets');
const SEED = resolve(DIR, 'concordium-seed.txt');
const IDENTITY = resolve(DIR, 'concordium-identity.json');
const EXPORT = resolve(DIR, 'concordium-wallet.export');
const WP = 'https://wallet-proxy.testnet.concordium.com';
const IDP_INDEX = 0; // Test IDP (Personal)
const REDIRECT = 'http://localhost:4999/confirm-identity';
const NET = 'Testnet';

const client = new ConcordiumGRPCNodeClient('grpc.testnet.concordium.com', 20000, credentials.createSsl(), { timeout: 20000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

mkdirSync(DIR, { recursive: true, mode: 0o700 });
if (!existsSync(SEED)) writeFileSync(SEED, generateMnemonic(wordlist, 256), { mode: 0o600 });
const wallet = sdk.ConcordiumHdWallet.fromSeedPhrase(readFileSync(SEED, 'utf8').trim(), NET);

async function idp() {
  const all = await (await fetch(`${WP}/v1/ip_info`)).json();
  const p = all.find((x) => x.ipInfo.ipIdentity === IDP_INDEX);
  if (!p) throw new Error('Test IDP not found on testnet');
  return p;
}

async function identity(p, global) {
  if (existsSync(IDENTITY)) return JSON.parse(readFileSync(IDENTITY, 'utf8'));
  const req = sdk.createIdentityRequestWithKeys({
    arsInfos: p.arsInfos,
    arThreshold: Math.min(Object.keys(p.arsInfos).length - 1, 255),
    ipInfo: p.ipInfo,
    globalContext: global,
    idCredSec: wallet.getIdCredSec(IDP_INDEX, 0).toString('hex'),
    prfKey: wallet.getPrfKey(IDP_INDEX, 0).toString('hex'),
    blindingRandomness: wallet.getSignatureBlindingRandomness(IDP_INDEX, 0).toString('hex'),
  });
  const url = `${p.metadata.issuanceStart}?${new URLSearchParams({
    scope: 'identity',
    response_type: 'code',
    redirect_uri: REDIRECT,
    state: JSON.stringify({ idObjectRequest: req }),
  })}`;
  // The Test IDP shows a form for FICTIONAL test attributes (no documents, no checks). Submitting it
  // redirects to REDIRECT#code_uri=<where the identity will appear>.
  let res = await fetch(url, { redirect: 'manual' });
  let base = url;
  let location = res.headers.get('location');
  for (let hops = 0; location && !location.startsWith(REDIRECT) && hops < 5; hops++) {
    base = new URL(location, base).toString();
    res = await fetch(base, { redirect: 'manual' });
    location = res.headers.get('location');
  }
  if (!location?.startsWith(REDIRECT)) {
    const html = await res.text();
    const form = new URLSearchParams();
    for (const m of html.matchAll(/type="hidden"\s+name="([^"]+)"\s+value="([^"]*)"/g)) form.set(m[1], m[2]);
    if (!form.has('id_cred_pub')) throw new Error(`Unexpected identity provider page (HTTP ${res.status}).`);
    const test = {
      firstName: 'Calledit',
      lastName: 'Testagent',
      sex: '9',
      dob: '19900101',
      countryOfResidence: 'DK',
      nationality: 'DK',
      idDocType: '1',
      idDocNo: 'TEST0001',
      idDocIssuer: 'DK',
      idDocIssuedAt: '20200101',
      idDocExpiresAt: '20350101',
      expiry: '2027-12',
    };
    for (const [k, v] of Object.entries(test)) form.set(k, v);
    res = await fetch(new URL('/api/submit', base), {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      redirect: 'manual',
    });
    location = res.headers.get('location');
    for (let hops = 0; location && !location.startsWith(REDIRECT) && hops < 5; hops++) {
      res = await fetch(new URL(location, base), { redirect: 'manual' });
      location = res.headers.get('location');
    }
    if (!location?.startsWith(REDIRECT)) throw new Error(`The identity provider did not redirect back (HTTP ${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
  const codeUri = new URLSearchParams(location.split('#')[1] ?? location.split('?')[1]).get('code_uri');
  if (!codeUri) throw new Error(`No code_uri in ${location}`);
  console.log('identity requested, waiting for the provider…');
  for (let i = 0; i < 60; i++) {
    const j = await (await fetch(codeUri)).json();
    if (j.status === 'done') {
      const value = j.token.identityObject.value;
      writeFileSync(IDENTITY, JSON.stringify(value), { mode: 0o600 });
      console.log('identity issued ✓');
      return value;
    }
    if (j.status === 'error') throw new Error(`Identity provider: ${j.detail}`);
    await sleep(3000);
  }
  throw new Error('Timed out waiting for the identity');
}

async function account(p, global, idObject) {
  if (existsSync(EXPORT)) return JSON.parse(readFileSync(EXPORT, 'utf8')).value.address;
  const credNumber = 0;
  const verifyKey = wallet.getAccountPublicKey(IDP_INDEX, 0, credNumber).toString('hex');
  const signKey = wallet.getAccountSigningKey(IDP_INDEX, 0, credNumber).toString('hex');
  const attributeRandomness = {};
  for (const k of Object.keys(sdk.AttributesKeys).filter((k) => isNaN(Number(k)))) {
    attributeRandomness[k] = wallet.getAttributeCommitmentRandomness(IDP_INDEX, 0, credNumber, sdk.AttributesKeys[k]).toString('hex');
  }
  const tx = sdk.createCredentialPayloadNoSeed(
    {
      revealedAttributes: [],
      idObject,
      globalContext: global,
      credNumber,
      ipInfo: p.ipInfo,
      arsInfos: p.arsInfos,
      attributeRandomness,
      credentialPublicKeys: { keys: { 0: { schemeId: 'Ed25519', verifyKey } }, threshold: 1 },
      idCredSec: wallet.getIdCredSec(IDP_INDEX, 0).toString('hex'),
      prfKey: wallet.getPrfKey(IDP_INDEX, 0).toString('hex'),
      sigRetrievelRandomness: wallet.getSignatureBlindingRandomness(IDP_INDEX, 0).toString('hex'),
    },
    sdk.TransactionExpiry.futureMinutes(60),
  );
  const sig = await sdk.signCredentialTransaction(tx, signKey);
  const payload = sdk.serializeCredentialDeploymentPayload([sig], tx);
  const hash = await client.sendCredentialDeploymentTransaction(payload, tx.expiry);
  const address = sdk.getAccountAddress(tx.unsignedCdi.credId).address;
  writeFileSync(
    EXPORT,
    JSON.stringify(
      {
        type: 'concordium-browser-wallet-account',
        v: 0,
        environment: 'testnet',
        value: { accountKeys: { keys: { 0: { keys: { 0: { signKey, verifyKey } }, threshold: 1 } }, threshold: 1 }, credentials: { 0: tx.unsignedCdi.credId }, address },
      },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  console.log(`account ${address}\n  credential ${sdk.TransactionHash.toHexString(hash)}`);
  return address;
}

async function balance(address) {
  try {
    const info = await client.getAccountInfo(sdk.AccountAddress.fromBase58(address));
    return Number(info.accountAmount.microCcdAmount) / 1e6;
  } catch {
    return undefined;
  }
}

const p = await idp();
const global = await client.getCryptographicParameters();
const idObject = await identity(p, global);
const address = await account(p, global, idObject);

let ccd = await balance(address);
for (let i = 0; ccd === undefined && i < 45; i++) {
  if (i === 0) console.log('waiting for the account to appear on chain…');
  await sleep(4000);
  ccd = await balance(address);
}
if (ccd === undefined) throw new Error('The account is not on chain yet. Run this again in a minute.');
if (ccd === 0) {
  const r = await fetch(`${WP}/v0/testnetGTUDrop/${address}`, { method: 'PUT' });
  console.log(`faucet: HTTP ${r.status}`);
  for (let i = 0; ccd === 0 && i < 30; i++) {
    await sleep(4000);
    ccd = await balance(address);
  }
}
console.log(`\n${address}: ${ccd} CCD\nhttps://ccdexplorer.io/testnet/account/${address}`);
