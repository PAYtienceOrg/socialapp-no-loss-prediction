# Called It × Concordium: an accountable market maker

Built for the Concordium Trusted Agents Hackathon (Encode Club, Dec 2026).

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
- `public/agent-card.json`: the Agent Card, served at `https://calledit-app.pages.dev/agent-card.json`

## Setup (testnet, about 30 minutes)

1. **Concordium account.** Install the Concordium browser wallet, switch to Testnet, create an
   identity with the test identity provider, open an account, and request test CCD from the
   faucet in the wallet.
2. **Keys** (both git-ignored in `.secrets/`):
   - Export the account key from the wallet (account → *Export private key*) to
     `.secrets/concordium-wallet.export`.
   - Put the market maker's Solana keypair in `.secrets/agent-solana.json`, as solana-keygen JSON
     or a base58 secret key. Its public key must equal `mm_pubkey` at
     https://api.paytience.app/health (today `7i9u…xwPd`); `status` prints it so you can compare.
3. **Register and link**, in this order:
   ```bash
   npm run ccd -- status          # checks both keys and the network
   npm run ccd -- register        # mints the agent NFT to your account
   npm run ccd -- link-solana     # CIS-8: the Solana key proves your account controls it
   npm run ccd -- set-reference   # the agent points at that Solana key
   npm run ccd -- card            # writes public/agent-card.json with the badge
   ```
4. **Publish the card**, then pin it:
   ```bash
   npm run build:web && npx wrangler pages deploy dist --project-name calledit --branch main
   npm run ccd -- set-uri         # pins the card's URL + SHA-256 on chain
   npm run ccd -- status          # Badge: valid ✓
   ```
5. **Accountability record** for a demo call:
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
- **Gate on it:** refuse to co-sign through a market maker whose badge is not valid. With several
  market makers (`mm_count`), route only to verified ones.
- **Next:** x402 for paid caller signals, settled in a stablecoin PLT with sponsored fees; and
  verified-human callers (Concordium ID age and region proofs over WalletConnect) on the
  leaderboard.
