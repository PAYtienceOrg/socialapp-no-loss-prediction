# Called It

**Get paid to call it.** A social prediction app on Solana. Every call is a real
[PAYtience](https://api.paytience.app/health) deal:
- you're paid in USDC the moment you call
- nothing can be liquidated
- you can copy any caller in one tap

Built for the Solana Perps and Prediction Markets hackathon (Consumer: social and copy
trading), 8 Dec 2026. Runs on **Solana devnet with test money**.

**Try it:** https://calledit-app.pages.dev (tap "Get 1,000 test USDC", then copy any call)

## What it does

- **Live feed of calls, straight from Solana.**
  - Every PAYtience position on the devnet program is shown as a call: ⬇ *SOL dips to
    $55 by Fri* or ⬆ *NVDA rises to $200 by the 19th*.
  - Each call shows its caller, when it was made, what it paid upfront, a live
    countdown and how far the price still has to move.
  - Filters: Live, Just called, and Called it.
- **What the crowd is calling.** For each asset, how many open calls say dip and how
  many say rise.
- **Copy a call with one hold.**
  - Called It takes the same call, or the closest one open right now, from the live
    PAYtience board.
  - It gets a firm quote and builds `open_position`, with the market maker as fee payer.
  - It signs on the device and sends the transaction to `POST /sign`. The market maker
    co-signs and broadcasts, and the reward lands in the same transaction.
- **Call pages** at `/c/<position address>`: a share link, a ready-made post for X, and
  a Solana Explorer link.
- **Leaderboard and caller pages.** Callers are ranked by what they were paid upfront,
  with hit rates. Nicknames and avatars (e.g. "Sunny Unicorn 🦄") come from the wallet
  address, so there are no accounts.
- **Device wallet and test money.**
  - A devnet keypair is made on the device.
  - One tap gets 1,000 test USDC from the PAYtience faucet.
  - The market maker pays fees and rent, so a dip call needs no SOL.
- **Sprout**, the PAYtience mascot, guides you through it.

### How a call works

| Call | PAYtience deal | You lock | Paid now | If it hits | If it misses |
|---|---|---|---|---|---|
| ⬇ Dips to $X | Buy Low | USDC | USDC reward | you buy the coin at $X | your USDC comes back |
| ⬆ Rises to $X | Sell High | the coin | USDC reward | you sell the coin at $X | your coin comes back |

The reward is yours either way. A call that hits trades at your price, even if the
market keeps going.

### Hit or miss

A call is judged against the settlement price PAYtience posts on chain. Devnet has no
posted prices yet, so until one is posted, an ended call is judged by the market price
when it ended (Coinbase candles, or CoinGecko for stock tokens), and the app says so.

## Run it

```bash
npm install
npx expo start --web   # or scan the QR code with Expo Go
```

To build and deploy the web app:

```bash
npx expo export -p web
npx wrangler pages deploy dist --project-name calledit --branch main
```

Optional environment variables:

| Variable | Default |
|---|---|
| `EXPO_PUBLIC_API_URL` | `https://api.paytience.app` |
| `EXPO_PUBLIC_SOLANA_RPC` | `https://api.devnet.solana.com` |
| `EXPO_PUBLIC_SITE_URL` | `https://calledit-app.pages.dev` (share links from the phone app) |

Before calling a change done: `npx expo lint` and `npx tsc --noEmit`.

## Where things are

- `src/app/(tabs)/index.tsx`: the feed (stats, crowd strip, filters, call cards)
- `src/app/copy/[id].tsx`: copy a call (board snap, outcomes, hold to confirm,
  celebration)
- `src/app/c/[id].tsx`: a call's own page (share, post on X, Explorer)
- `src/app/(tabs)/leaders.tsx`, `src/app/caller/[id].tsx`: leaderboard and caller pages
- `src/app/(tabs)/me.tsx`: device wallet, test money, my calls
- `src/lib/feed.ts`: reads every position from chain; call time, hit or miss, crowd,
  leaderboard
- `src/lib/copy.ts`: plan against the board, then RFQ → build → sign → co-sign →
  confirm
- `src/live/*`: PAYtience API client, transaction builder and device wallet

## Built during the hackathon, and what's reused

**New for the hackathon** (written 8 Dec 2026):
- every screen in `src/app/`: feed, copy, call page, leaderboard, caller page, Me, welcome
- `src/components/calls.tsx`: call cards, crowd strip, status pills, avatars
- `src/lib/feed.ts`, `copy.ts`, `me.ts`, `share.ts`, `nick.ts`, `format.ts`, `store.ts`
- `src/live/client.ts`, plus `fetchAllPositions` in `src/live/chain.ts`
- `public/index.html` (share previews) and the docs

**Copied or adapted from our earlier apps** (they predate the hackathon):
- From PAYtience Mobile:
  - `src/components/Sprout.tsx`, `Icon.tsx`, `Art.tsx` and `ui.tsx`
  - `src/theme/index.ts`
  - `src/live/api.ts`, `chain.ts`, `wallet.ts`, `config.ts` and `polyfills.ts`
  - `src/data/logos.ts`, and the icons and images in `assets/`
- From Hunch: `src/components/PhoneFrame.tsx`, `HoldButton.tsx` and `Confetti.tsx`, and
  `src/lib/history.ts` and `haptics.ts`
- The PAYtience Solana program, backend and market-maker desk that Called It trades
  against

## Docs

[docs/SPEC.md](docs/SPEC.md) (product), [docs/PLAN.md](docs/PLAN.md) (build plan),
[docs/SUBMISSION.md](docs/SUBMISSION.md) (submission text and demo script).
