# Called It on Base: plan

**Status:** built 2026-12-13 (steps 0–6 and 8; step 7, settling from the app, is not built). Tested on
the web preview through a temporary CORS proxy with the gate off: one $25 NVDAc dip copy opened
position #3 on Base Sepolia, and `/c/base-3` shows it. After `app.paytience.app` started sending
`access-control-allow-origin: *` (dashboard `functions/api/base/_shared.ts`), a second $25 NVDAc dip
copy went through on the web preview with no proxy and the Concordium gate on (agent #2249): position
#4, $0.27 paid upfront. Not yet run on a phone.
The Base maker is registered on Concordium testnet (agent #2249, badge valid, 2026-12-13).
Waiting on: CORS on `app.paytience.app` for the web build (decision 2).

**Goal:** Called It shows and copies calls on PAYtience's Base deployment (Coinbase tokenized
stocks), next to the Solana calls it has today.

## 1. What already exists on Base (checked live, 2026-12-13)

The Base side lives in `dashboard-breezepocket`. **All of it is untracked in git** (`base/`,
`functions/api/base/`, `src/lib/base.ts`, `src/data/base-sepolia.json`), although it is deployed.
Commit it there before Called It depends on it.

| Piece | Where | Notes |
|---|---|---|
| `PaytienceBase` contract | Base Sepolia (84532) `0x7bC4dB9E89cEc84DFfe2f2c91c113C3316DA1Ff1` | The maker signs an EIP-712 quote; `open(q, sig)` locks both sides and pays the reward in the same tx; anyone can `settle(id)` after expiry |
| 8 test RWAs | `base-sepolia.json` → `stocks` | TSLAc, NVDAc, AAPLc, MSFTc, AMZNc, GOOGLc, METAc, MSTRc. 8 decimals; each has a Chainlink-shaped test NAV feed |
| Test USDC | `0x1f5c44d29D7Ee52888e6D972304adf2d79376d25` | 6 decimals |
| Maker / operator | `0x4ea80f173A6F61cdB6C091f9840Ea38F21ECDe26` | `isMaker` = true on chain |
| `POST /api/base/quote` | `app.paytience.app` | Body `{user, symbol, product 0/1, amount, strike, expiry, yieldPct}`. Caller supplies `yieldPct`, capped at 5 %; notional capped at $50k; 60 s TTL; **403 for US visitors** |
| `POST /api/base/faucet` | same | 10,000 test USDC + ~$1,000 of the chosen stock + 0.0005 ETH when the wallet is low on gas |
| `POST /api/base/nav` | same | Copies Coinbase's mainnet NAV into the Sepolia feed so a position can settle |

On chain today: `positionCount()` = 2. Multicall3 is deployed at its usual address.
`GET /health` on `api.paytience.app` does **not** list the `…c` assets: the Base quote is priced
from the Solana board of the matching asset (TSLAc → TSLAon) and capped by the quote function.

## 2. How Base differs from the Solana path

| | Solana (today) | Base |
|---|---|---|
| Wallet | `Keypair` in SecureStore | needs a separate EVM key |
| Who sends the tx | user partial-signs, maker co-signs and pays gas | `open()` requires `msg.sender == user`: **the user sends approve + open and pays ETH** |
| Quote | `/rfq` → `/sign` on `api.paytience.app` | `/api/base/quote` on `app.paytience.app`; yield % comes from the Solana board |
| Feed | `getProgramAccounts` | `positionCount` + `getPosition(i)` via multicall |
| Call id | position address (base58) | integer id |
| Settlement price | settlement PDA, else CoinGecko | `settlePrice` / `exercised` in the position once settled, else Coinbase NAV |
| Trust gate | Concordium agent for the Solana maker key | **none yet** (see decision 1) |
| Region | everyone | not available in the US |

## 3. Build steps

Each step ends with `npx expo lint` and `npx tsc --noEmit` clean, and a commit.

**0. Prerequisites**
- Commit the Base work in `dashboard-breezepocket`.
- Check the SDK 58 docs (AGENTS.md), then `npx expo install viem`. viem is pure JS, so Expo Go still
  works. It needs `crypto.getRandomValues`, which `src/live/polyfills.ts` already covers.

**0b. Register the Base maker on Concordium** (decided: option 1a)

The registry already supports EVM keys: CIS-8 takes `secp256k1-uncompressed` keys with an
`ethereum-personal-sign` proof, and the MCP server builds canonical bytes for namespace
`eip155:84532` (checked 2026-12-13).

- **A second agent, same owner.** A CIS-8004 agent has one `external_reference`, and #2162
  already points at the Solana key. So mint a second agent, "Called It market maker on Base",
  to the same Concordium account `4JT6…Rrm`, with its own Agent Card
  (`public/agent-card-base.json`) and badge. One accountable owner stands behind both keys.
- **The key.** The Base maker is the dashboard's `OPERATOR_KEY` (a Cloudflare secret). Put a copy
  in `.secrets/agent-base.key` (git-ignored). Only `link-base` reads it, to sign the CIS-8 proof
  once.
- **`scripts/concordium/registry.mjs`**: add a `CHAIN=base` mode.
  - `link-base`: fetch the canonical bytes for the 65-byte uncompressed public key (`04…`), sign
    them with EIP-191 personal-sign (viem), then `build_cis8_register`. A dry run against the CIS-8
    contract (throwaway key, 2026-12-13) accepts the 65-byte form and rejects the 64-byte form.
  - `register`, `card`, `set-uri` and `set-reference` take `AGENT_TOKEN_ID` for the new agent and
    use the Base key, card and skills. The card says it quotes and signs EIP-712 quotes; it does
    not pay gas.
  - `status` reports both keys.
- **Order**, each step on Concordium testnet:
  1. `register`
  2. `card` (then commit and push the card)
  3. `set-uri`
  4. `link-base`
  5. `set-reference`
  6. `status` should show the Base badge as valid.
- **App: `src/live/concordium.ts` and `src/lib/agent.ts`**
  - Generalise `verifySolanaAgent(pubkey)` to `verifyAgent(key: ExternalKey)`, keyed in the cache
    by `namespace:hex`. The labels say "Solana key" or "Base key".
  - CIS-8 is keyed by *public key*, but a quote and a position only name the maker's *address*.
    In `copy.ts`, recover the public key from the quote's EIP-712 signature (viem
    `recoverPublicKey`), check that it hashes to `quote.maker`, then gate on that key. This
    checks exactly the key that signed the quote.
  - For call pages, which have no signature, store the maker's public key in
    `src/data/base-sepolia.json` next to its address. Check that the key hashes to the address
    before using it.
  - `/agent?key=…` accepts a Base address too.
- **Docs:** add the new agent, the key link and the badge to the testnet table in
  `docs/CONCORDIUM.md`.

**1. Base client: `src/live/base.ts`** (new)
- Port the addresses, ABIs, `BASE_STOCKS` (symbol → `deskAsset`, mainnet NAV feed) and
  `mainnetNav()` from the dashboard's `src/lib/base.ts`. Copy `base-sepolia.json` into
  `src/data/`.
- Add `positionCount` and `getPosition` to the ABI (the dashboard has neither), plus
  `fetchAllBasePositions()` built on multicall.
- `requestBaseQuote` / `requestBaseFaucet` / `requestNavPost` against an absolute
  `EXPO_PUBLIC_BASE_API_URL` (default `https://app.paytience.app`). Send the body as
  `text/plain` so the browser makes no CORS preflight (see decision 2).
- `config.ts`: `BASE_RPC` (`https://sepolia.base.org`), Basescan helpers.

**2. EVM practice wallet: `src/live/wallet.ts`**
- Second key `paytience.evm.v1` in SecureStore / localStorage. Generate it from
  `ExpoCrypto.getRandomBytes(32)` and load it with viem's `privateKeyToAccount`.
- Create it lazily, on the first Base action, so Solana-only users never see it.
- `me.ts`: add `evmAddress` and Base balances (ETH, USDC, each `…c` token).

**3. Feed model: `src/lib/feed.ts`**
- `Call` gains `chain: 'solana' | 'base'`; `address` becomes the chain-tagged id
  (`base-12`). Solana ids stay unchanged, so existing `/c/…` links keep working.
- `toBaseCall()`: product 0 → rise, 1 → dip; `strike / 1e6` → target; `premium / 1e6` →
  reward; `openedAt` → `calledAt` (no signature lookup needed).
- `refreshFeed` merges both chains. A Base RPC failure must not empty the Solana feed.
- Finals: a settled Base position uses its own `settlePrice` (source `chain`); before that,
  Coinbase NAV labelled `market`. Price history: reuse the matching `…on` coin's CoinGecko id.

**4. Coins and UI**
- `coins.ts`: the 8 `…c` symbols as `stock`, `coinAbout` naming Coinbase and Base.
- Show TSLAc as its **own coin** next to TSLAon (as the dashboard does), with a small chain
  badge (Solana / Base) on coin rows, call cards and the call page. Logos: reuse the `…on` ones.
- Call page `/c/[id]`: parse `base-<n>`, Basescan link instead of Solana Explorer.
- Search: "tesla" finds both TSLAon and TSLAc.
- Copy: "devnet" becomes "test money" where a screen can show either chain.

**5. Copy a Base call: `src/lib/copy.ts`**
- Offers: fetch the board of `deskAsset` (TSLAon), snap to a target and date as today, and send
  that cell's `yield_pct` as `yieldPct`. If the board is empty (US market closed), port the
  dashboard's `modelCells` fallback, or show "preview only": decide during the build.
- Send: quote → check allowance → `approve` (USDC for a dip, the stock for a rise) → `open` →
  wait for the receipt → `addCall` with `base-<id>` from the `Opened` event.
- Steps in the hold-to-confirm sheet: "Approving…", "Locking…". Show that the user pays a
  little test ETH for gas.
- `friendly()`: US 403, "No yield for this strike", "Max $50,000 per position", the contract's
  `BadQuote(...)` reasons, and not enough ETH for gas.

**6. Test money**
- Deposit on a Base coin calls `/api/base/faucet` with that symbol (USDC, the stock and gas in
  one go). Keep the app's own 1-hour cooldown, since the Base faucet has none.

**7. Settlement (optional, last)**
- On an ended, unsettled Base call: "Settle now" → `/api/base/nav` → `settle(id)` from the
  user's EVM wallet. Skip it if time is short: the feed already shows hit or miss.

**8. Docs:** README, SPEC §3 (the call-to-deal table, now for both chains) and the submission copy.

## 4. Decisions for you

1. ~~**The Concordium gate on Base.**~~ **Decided 2026-12-13: register the Base maker key**
   as a second agent under the same Concordium owner (step 0b).
2. **CORS for the web build.** The app already sends `text/plain`, so browsers make no preflight,
   but the functions' POST responses carry **no `Access-Control-Allow-Origin`**. A browser sends the
   request (the faucet does mint) but can't read the answer, so on the web a quote never arrives.
   Native is fine. (Checked 2026-12-13 from `localhost:8081`.)
   - **(a) Add `access-control-allow-origin: *` to `json()`** in the dashboard's
     `functions/api/base/_shared.ts`, and redeploy `app.paytience.app`. *Recommended:* one line.
   - (b) Proxy `/api/base/*` through Called It's own Pages project (doesn't help `expo start --web`).
3. **One person, two addresses.** Nicknames, follows and the leaderboard are keyed by wallet.
   - **(a) Treat the EVM address as its own caller** for now. *Recommended:* simplest, nothing
     to link.
   - (b) Link them on the device (show one profile on your own phone only).
   - (c) Link them publicly (needs a signed link stored somewhere).
4. **US users.** The quote and faucet refuse US visitors. Base coins are listed for everyone
   and the refusal is explained at copy time (recommended), or Base is hidden after the first 403.
5. **Mainnet later.** The contract is mainnet-ready (real TSLAc + Coinbase Chainlink feeds), but
   real money on Base means real stocks under Regulation S. Keep this plan on Sepolia.
