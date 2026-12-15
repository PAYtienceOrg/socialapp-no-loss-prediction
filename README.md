# Called It

**Get paid to call it.** A social prediction app on Solana. Every call is a real
[PAYtience](https://api.paytience.app/health) deal:
- you're paid in USDC the moment you call
- nothing can be liquidated
- you can copy any caller in one tap

Built for the Solana Perps and Prediction Markets hackathon (Consumer: social and copy
trading), 8 Dec 2026. Runs on **Solana devnet with test money**.

**Try it:** https://calledit-longtail.pages.dev (Long Tail build, with the CoinGecko odds check) · https://calledit-app.pages.dev (tap "Get 1,000 test USDC", then copy any call)

## Long Tail: Consumer Apps with CoinGecko Data

Called It pays you upfront to call where a price goes. The hard part for someone new is
picking a target: *is "SOL dips to $54 by Friday" likely, or a long shot?* For Long Tail
we built a CoinGecko-powered **odds check** that answers that in one plain sentence on
every order, before you sign.

> **Has this happened before? 67%**
> In the last 90 days, SOL was 3.5% or more lower 9 days later about 7 times in 10.

### What we built for Long Tail (16 Dec 2026)

Called It itself was started on 8 Dec 2026 (see *Built during the hackathon* below).
This feature is new and separate:

- **Odds check** (`src/components/odds.tsx`, `oddsFrom` in `src/lib/history.ts`). It's on
  the order screen (`/trade/<coin>`) and the copy screen (`/copy/<call>`).
  - It takes CoinGecko's price history for the coin: hourly points over 90 days for
    calls up to 20 days, daily points over 365 days for longer calls.
  - Every hour (or day) in that history is a starting point. It counts how often the
    price, the same number of days later, had made at least the move the call needs
    (target ÷ price now).
  - It shows the share as a percentage, a bar and one sentence a newcomer can read.
  - It also shows today's change, this week's change and the 24h range.
- **Market card** on each coin's About tab: 24h and 7d change, 24h range, volume, market
  cap and all-time high.
- **Cached CoinGecko proxy** (`functions/api/cg/[[path]].js`), a Cloudflare Pages Function.
  - The API key stays server side as a Pages secret and never ships in the app.
  - Responses are cached for 5 minutes and shared by every visitor.
  - Only the read-only endpoints below are allowed through.
- **Attribution.** "Price data by CoinGecko", linked to coingecko.com, sits next to every
  CoinGecko number: the chart, the odds check and the market card.

| Odds check on the order screen | Market card on a coin's About tab |
|---|---|
| ![Odds check](docs/longtail/odds-check.jpg) | ![Market card](docs/longtail/market-card.jpg) |

### How CoinGecko API is used

| Endpoint | Used for |
|---|---|
| `/coins/{id}/market_chart` | the coin page chart (1D–1Y), and the price history the odds check counts over |
| `/coins/markets` | the market card and the "today / this week / 24h range" line in the odds check |
| `/coins/{id}/market_chart/range` | the market price when a call ended, for calls with no settlement price on chain yet |
| `/search` | finding the CoinGecko id for a coin not in our list |

Called It covers crypto (SOL, BTC, ETH, JUP, PYTH, RAY, SKR), gold (PAXG) and Ondo
tokenized stocks and ETFs on Solana (TSLAon, NVDAon, SPYon…). CoinGecko is the only
price history in the app. Private pre-IPO companies have no market, so they get no chart
and no odds check.

### How Solana is used

- Every call is a real position in the PAYtience program on **Solana devnet**. The feed
  is read straight from chain with `getProgramAccounts`, one row per position.
- Making or copying a call builds a transaction that the market maker co-signs. It's
  signed with a wallet made on your device and sent to devnet. The upfront pay lands in
  your wallet as soon as the call lands.
- Settlement prices are read from chain. Explorer links are on every call.

### Setup

```bash
npm install
cp .env.example .env    # all optional
npx expo start --web
```

In local dev the app calls CoinGecko's public API directly, with no key. The deployed
web app calls its own `/api/cg` proxy. To give the proxy a key:

```bash
npx wrangler pages secret put COINGECKO_API_KEY --project-name <your project>
npx wrangler pages secret put COINGECKO_PLAN --project-name <your project>   # "pro" for a paid plan, "demo" for the free Demo plan
```

## What it does

Five tabs, in the order social trading apps like FOMO use them: Home, Search, Feed,
Leaderboard and Profile. The look is dark and dense, with Sprout kept for the friendly
moments.

- **Home.**
  - Your test balance, with a **Deposit** button (1,000 test USDC, once an hour).
  - The biggest payouts right now.
  - The coins people are calling: live price, and how many open calls say dip or rise.
    Filter by All, Crypto, Stocks or Pre-IPO, and tap one for its coin page.
- **Search.** Just a search box, with Sprout until you type. Matches coins by symbol or
  name ("tesla") and callers by name, handle or wallet.
- **Coin pages**, like FOMO's: the price with a chart you can drag across (1D to 1Y),
  dashed lines at the nearest live dip and rise targets, then *Holders* (who has a live
  call on it, by how much they locked), *Feed* (every call on it) and *About*.
  **Dip** and **Rise** buttons at the bottom open the order screen, with a link above
  them to copy the best-paying live call instead.
- **Make your own call, no copying** (`/trade/<symbol>`): pick Dip or Rise, $25/$50/$100,
  an end date and a target from the market makers' live offers (each shows its upfront
  pay), then hold to send. Same quote and signing path as copying.
- **Feed: every call, straight from Solana.**
  - Every PAYtience position on the devnet program is shown as a call: ⬇ *SOL dips to
    $55 by Fri* or ⬆ *NVDA rises to $200 by the 19th*.
  - Each row shows the caller, dip or rise, when it was made, what it paid upfront, and
    the time left or whether it hit, with a **Copy** button.
  - Newest first, with a **Following** on/off switch at the top right.
- **Leaderboard**, three ways, over all time, 30 days, 7 days or 24 hours, with the same
  **Following** switch at the top right to narrow it to you and the callers you follow:
  - *Traders*: callers by what they were paid upfront, with hit rates and your rank.
  - *Positions*: the single calls that paid the most.
  - *Clans*: every caller joins the clan of their animal (Witty Duck → Duck Clan); clans
    rank by what their members were paid, and open to show the members.
- **Profile.** Your caller page: a **profit & loss graph** (upfront pay, plus or minus
  how calls that hit ended, against just holding what was locked; drag to read any
  point), your record, your test money, and your live and ended calls. Anyone's caller
  page has the same layout, with a Follow button. Following is kept on the device.
- **Copy a call with one hold.**
  - Called It takes the same call, or the closest one open right now, from the live
    PAYtience board.
  - It gets a firm quote and builds `open_position`, with the market maker as fee payer.
  - It signs on the device and sends the transaction to `POST /sign`. The market maker
    co-signs and broadcasts, and the reward lands in the same transaction.
- **Call pages** at `/c/<position address>`: a share link, a ready-made post for X, and
  a Solana Explorer link.
- **No accounts.** Nicknames, handles and avatars (e.g. "Sunny Unicorn 🦄
  @unicorn_mew") come from the wallet address.
- **Device wallet and test money.**
  - A devnet keypair is made on the device.
  - One tap gets 1,000 test USDC from the PAYtience faucet.
  - The market maker pays fees and rent, so a dip call needs no SOL.
- **Sprout**, the PAYtience mascot, guides you through it.

### Verified by Concordium

The market maker that co-signs every call is a registered agent on Concordium's Agent Registry,
with its Solana key linked to an accountable, identity-checked owner. The copy screen, the order
screen and every call page check that live and show **Verified by Concordium**. Tap it for the
full record. Demo: https://calledit-app-concordium.pages.dev/agent. See
[docs/CONCORDIUM.md](docs/CONCORDIUM.md).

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
npm run build:web   # expo export, then moves the fonts where Pages will upload them
npx wrangler pages deploy dist --project-name calledit-app --branch main
```

Optional environment variables:

| Variable | Default |
|---|---|
| `EXPO_PUBLIC_API_URL` | `https://api.paytience.app` |
| `EXPO_PUBLIC_SOLANA_RPC` | `https://api.devnet.solana.com` |
| `EXPO_PUBLIC_SITE_URL` | `https://calledit-app.pages.dev` (share links from the phone app) |
| `EXPO_PUBLIC_COINGECKO_PROXY` | the web app's own `/api/cg`; CoinGecko's public API in local dev |

Before calling a change done: `npx expo lint` and `npx tsc --noEmit`.

## Where things are

- `src/app/(tabs)/index.tsx`: Home (balance, biggest payouts, coins by group)
- `src/app/(tabs)/search.tsx`, `feed.tsx`, `leaderboard.tsx` and `profile.tsx`: the
  other four tabs
- `src/app/coin/[asset].tsx`: the coin page; `src/components/PriceChart.tsx` draws its
  chart and `src/data/coins.ts` has the coin names and About text
- `src/app/trade/[asset].tsx`: the order screen; `src/components/order.tsx` holds what
  it shares with the copy screen (plan card, outcomes, test-money card, hold button,
  paid screen)
- `src/components/calls.tsx`: feed rows, leaderboard rows, coin rows and payout cards
- `src/components/profile.tsx`: the profile layout, shared by the Profile tab and
  `/caller/<wallet>`
- `src/app/copy/[id].tsx`: copy a call (board snap, outcomes, hold to confirm,
  celebration)
- `src/app/c/[id].tsx`: a call's own page (share, post on X, Explorer)
- `src/lib/follow.ts`: who you follow, kept on the device
- `src/lib/feed.ts`: reads every position from chain; call time, hit or miss, crowd,
  leaderboard
- `src/lib/copy.ts`: plan against the board, then RFQ → build → sign → co-sign →
  confirm
- `src/live/*`: PAYtience API client, transaction builder and device wallet
- `scripts/pages-assets.mjs`: runs after `expo export`. It moves the font files out of
  `dist/assets/node_modules`, because Cloudflare Pages never uploads a folder with that
  name.

## Built during the hackathon, and what's reused

**New for the hackathon** (written 8 Dec 2026):
- every screen in `src/app/`: Home, Search, Feed, Leaderboard, Profile, copy, call page,
  caller page and welcome
- `src/components/calls.tsx` and `profile.tsx`: feed, leaderboard and coin rows, status,
  avatars, and the profile layout
- `src/lib/feed.ts`, `copy.ts`, `me.ts`, `follow.ts`, `share.ts`, `nick.ts`, `format.ts`
  and `store.ts`
- `scripts/pages-assets.mjs`
- `src/live/client.ts`, plus `fetchAllPositions` in `src/live/chain.ts`
- `public/index.html` (share previews) and the docs

**Copied or adapted from our earlier apps** (they predate the hackathon):
- From PAYtience Mobile:
  - `src/components/Sprout.tsx`, `Icon.tsx`, `Art.tsx` and `ui.tsx`
  - `src/theme/index.ts`
  - During the hackathon, `ui.tsx` and the theme were reworked into the dark theme. The
    top bar, tabs, section heads, empty states and new icons were added.
  - `src/live/api.ts`, `chain.ts`, `wallet.ts`, `config.ts` and `polyfills.ts`
  - `src/data/logos.ts`, and the icons and images in `assets/`
- From Hunch: `src/components/PhoneFrame.tsx`, `HoldButton.tsx` and `Confetti.tsx`, and
  `src/lib/history.ts` and `haptics.ts`
- The PAYtience Solana program, backend and market-maker desk that Called It trades
  against

## Docs

[docs/SPEC.md](docs/SPEC.md) (product), [docs/PLAN.md](docs/PLAN.md) (build plan),
[docs/SUBMISSION.md](docs/SUBMISSION.md) (submission text and demo script).
