# Called It × Concordium: an accountable market maker

Built for the Concordium Trusted Agents Hackathon (Encode Club, Dec 2026).

**Live demo:** https://calledit-app-concordium.pages.dev (the market maker's record:
[/agent](https://calledit-app-concordium.pages.dev/agent)). It's built from this branch only and
deployed to its own Cloudflare Pages project:

```bash
npm run build:web
npx wrangler pages deploy dist --project-name calledit-app-concordium --branch main
```

## The problem

Every call in Called It, made or copied, is quoted, paid for, co-signed and broadcast by an
automated agent: the PAYtience market maker. It holds a Solana key, pays the fees, and moves real
collateral on your behalf. Copy-trading apps ask people to trust a bot they can't identify.

## What we built

The market maker is now a registered, accountable agent on Concordium. Called It checks that
before every trade, starting from nothing but the Solana key that will co-sign it:

```
Solana key (mm_pubkey from the desk, or the market maker on a call)
   │  CIS-8 External Key Registry: the Solana key signed a canonical message, verified on chain
   ▼
Concordium account (opened from an identity checked by an identity provider)
   │  CIS-8004 Agent Registry: agent NFT whose external_reference is that Solana key
   ▼
Agent Card (A2A + ERC-8004 format), SHA-256 pinned on chain
   │
   ▼
Verified by Concordium badge, checked live
```

- **The gate:** Called It only sends a call that a verified market maker will co-sign. After the
  firm quote, it checks the exact key the quote names as co-signer, before anything is signed. If
  that key isn't verified, or Concordium can't be reached, nothing is sent (it fails closed). The
  hold button is disabled with "Market maker not verified" until the check passes.
  `EXPO_PUBLIC_CCD_REQUIRE_VERIFIED=false` turns it off for local testing.
- **In the app:** a *Verified by Concordium* row on the copy screen, the order screen and every
  call page. Tap it for the market maker's record: each check, live from Concordium testnet, with
  CCDExplorer links. If any link in the chain fails, the row says so.
- **No config:** the app reads the market maker's Solana key from the desk (`/health`, the board
  and each call's on-chain `market_maker`) and looks it up on Concordium. Nothing is hard-coded.
- **Accountability log:** `npm run ccd -- anchor <solana signature>` writes a `RegisterData`
  record on Concordium for a Solana call, so every trade can be traced to an accountable agent
  (EU AI Act Article 12 record keeping).
- **No new native modules:** plain `fetch` to the hosted Agent Registry service (REST + MCP, open
  CORS). Works in Expo Go, dev builds and on the web.

### Concordium components used

| Component | Where |
|---|---|
| Agent Registry (CIS-8004) | `register`, `setExternalReference`, `setAgentURI`; app reads `agent_by_external_reference` |
| External Key Registry (CIS-8), `solana-ed25519` proof | `link-solana`; app reads `owner_of_key` |
| Verified by Concordium badge + Agent Card | `card` (badge extension), app calls `/v1/check-badge/{badge}` |
| Agent Registry MCP server | builds every sign-ready payload; app's lookups |
| Concordium identity | the accountable owner is a Concordium account, so a checked identity |
| RegisterData | `anchor`: per-trade accountability records |

### Files

- `src/live/concordium.ts`: registry client and the trust verdict (`verifySolanaAgent`)
- `src/lib/agent.ts`: one cached lookup per Solana key, shared by every screen
- `src/components/AgentBadge.tsx`: the *Verified by Concordium* row
- `src/app/agent.tsx`: the market maker's Concordium record
- `scripts/concordium/registry.mjs`: register, link, card, pin, anchor (`npm run ccd -- <command>`)
- `public/agent-card.json`: the Agent Card, served from this repo on GitHub (its SHA-256 is pinned on chain)
- `scripts/concordium/testnet-account.mjs`: testnet only, makes a Concordium account (test identity,
  account, faucet) without the browser wallet

## Live on Concordium testnet

| What | Link |
|---|---|
| Accountable owner account | [4JT6…Rrm](https://ccdexplorer.io/testnet/account/4JT6FdmUGTTbZZqkvX2AYQNKrWtCP8dEv3wVpUL95R364TwRrm) |
| Agent registered (CIS-8004 `register`) | [39cb…16d9](https://ccdexplorer.io/testnet/transaction/39cbb03e48c941858cc503b241867b33b41631b641eb1d479c5240ebf8d316d9) |
| Agent Card pinned (`setAgentURI`) | [2b02…8626](https://ccdexplorer.io/testnet/transaction/2b024800292fee367fd527472ce0c194c60ec48fec302778d5cb4772da978626) |
| Market maker's Solana key `7i9u…xwPd` linked (CIS-8 `registerExternalKey`) | [dd9e…4648](https://ccdexplorer.io/testnet/transaction/dd9eb897b2b40ab54933098e793681c51d2d86628d7c15b127d49d656aa34648) |
| Agent #2162 points at that key (`setExternalReference`) | [46ce…d89d](https://ccdexplorer.io/testnet/transaction/46ce696d44292f259ecfd5f816277652463c4976e206bd5a5ca127d6813cd89d) |
| Verified by Concordium badge `JyP9W3D5Hj6tzzypDPrT1` | [badge check](https://agent-registry-mcp.concordium.com/v1/check-badge/JyP9W3D5Hj6tzzypDPrT1) |
| Accountability record for a Solana call (`RegisterData`) | [7be3…8968](https://ccdexplorer.io/testnet/transaction/7be307114ca37d488f2318cdf873a4efa1085e81fabeea34415fa32671258968) |
| **Base** market maker agent #2249 registered | [3f3f…ad1b](https://ccdexplorer.io/testnet/transaction/3f3f1a43f883b0081815e816a480728a116ed3c4d3ddfa87c27e036fca03ad1b) |
| Base maker key `0x4ea8…DE26` linked (CIS-8, `ethereum-personal-sign`) | [d79c…a7f3](https://ccdexplorer.io/testnet/transaction/d79ce43403512d2ba2b59c7cf4931c895263251ad487d6882dfd64afdc99a7f3) |
| Agent #2249 points at that key (`setExternalReference`) | [25ca…9b44](https://ccdexplorer.io/testnet/transaction/25ca2d9c87d3031c3abcb2e2f7dd25963380513c661b9863c3a3cc55dbb19b44) |
| Base Agent Card pinned (`setAgentURI`) | [9638…21cb](https://ccdexplorer.io/testnet/transaction/96385b96fe84c2bc644934902942f019960315ab4d6ea88cd2112dd13bc821cb) |
| Base badge `JyP9XgRyKyVeBremtCoJH` | [badge check](https://agent-registry-mcp.concordium.com/v1/check-badge/JyP9XgRyKyVeBremtCoJH) |
| Agent Registry contract | [<12802,0>](https://ccdexplorer.io/testnet/instance/12802/0) |

## Setup (testnet)

1. **Concordium account.** Either run `node scripts/concordium/testnet-account.mjs` (fictional test
   identity, account and faucet CCD; writes `.secrets/concordium-wallet.export`), or use the
   Concordium browser wallet on Testnet and export the account key to that file.
2. **Solana key.** Put the market maker's Solana keypair in `.secrets/agent-solana.json`, as
   solana-keygen JSON or a base58 secret key (or point `SOLANA_KEYPAIR` at it). Its public key must
   equal `mm_pubkey` at https://api.paytience.app/health (today `7i9u…xwPd`). Only `link-solana`
   needs the secret; the other commands use the public key from the desk.
3. **Register, link and pin**, in this order (everything is git-ignored under `.secrets/`):
   ```bash
   npm run ccd -- status          # account, Solana key, link, agent, badge
   npm run ccd -- register        # mints the agent NFT to your account
   npm run ccd -- card            # writes public/agent-card.json with the badge; commit + push it
   npm run ccd -- set-uri         # pins the card's URL + SHA-256 on chain (waits for it to be live)
   npm run ccd -- link-solana     # CIS-8: the Solana key proves your account controls it
   npm run ccd -- set-reference   # the agent points at that Solana key
   npm run ccd -- status          # Badge: valid ✓
   ```
4. **Base market maker** (a second agent under the same account, for the EVM key that signs Base
   quotes; see docs/BASE.md). Put its private key (the quote signer's `OPERATOR_KEY`) in
   `.secrets/agent-base.key`, then:
   ```bash
   CHAIN=base npm run ccd -- register
   CHAIN=base npm run ccd -- card        # writes public/agent-card-base.json; commit + push it
   CHAIN=base npm run ccd -- set-uri
   CHAIN=base npm run ccd -- link-base   # CIS-8, ethereum-personal-sign proof
   CHAIN=base npm run ccd -- set-reference
   CHAIN=base npm run ccd -- status      # Badge: valid ✓
   ```
5. **Accountability record** for a call:
   ```bash
   npm run ccd -- anchor <solana transaction signature>
   ```

Every command prints its CCDExplorer link. Options: `CCD_NETWORK`, `AGENT_URI`, `AGENT_TOKEN_ID`,
`SOLANA_NAMESPACE`, `CCD_WALLET_FILE`, `SOLANA_KEYPAIR`. App overrides: `EXPO_PUBLIC_CCD_NETWORK`,
`EXPO_PUBLIC_CCD_SOLANA_NAMESPACE`, and `EXPO_PUBLIC_CCD_AGENT_SOLANA_KEY` (only replaces the
desk's `mm_pubkey` on the copy screen; the order screen and call pages always check the market
maker named in the quote or on chain).

## Demo (3 minutes)

1. Feed → copy a call. Above the hold button: **Verified by Concordium**.
2. Tap it: the market maker's record. Five checks, live from testnet. Open the owner and the
   registry on CCDExplorer.
3. Hold to copy. The call lands on Solana; open its call page: the same row, now for the market
   maker that actually co-signed it (read from the position on chain).
4. Run `anchor` with that call's signature and open the record on CCDExplorer.
5. Show `/agent?key=<unregistered key>`: *Not verified on Concordium*. A bot nobody stands behind
   is flagged.

## Path to production

- **Mainnet registry:** CIS-8004 `<10082,0>` and CIS-8 `<10081,0>`, set with `CCD_NETWORK=mainnet`;
  the app switches with `EXPO_PUBLIC_CCD_NETWORK=mainnet`. The Solana namespace moves to mainnet's
  CAIP-2 id.
- **Real identity:** the owner account is opened with Concordium ID instead of the test identity
  provider. This works for a company too, through an LEI (Global FinReg).
- **Every trade logged:** move `anchor` into the desk, so it writes the record right after it
  co-signs, and show the record link on each call page.
- **Route by badge:** with several market makers (`mm_count`), ask only verified ones for quotes.
- **Next:** x402 for paid caller signals, settled in a stablecoin PLT with sponsored fees; and
  verified-human callers (Concordium ID age and region proofs over WalletConnect) on the
  leaderboard.
