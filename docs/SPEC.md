# Called It: product spec

**Status:** plan · written 2026-12-08 for the Solana Perps and Prediction Markets hackathon
(Consumer track: social and copy trading). Submissions close 8 Dec, 4:00pm ET.

## 1. One line

**Get paid to call it.** Call where a coin or stock will be on a date, get paid in USDC
the moment you call, and copy the callers who keep getting it right.

## 2. The user and the problem

- **User:** someone on their phone who has opinions about prices ("SOL dips to $55 this
  week") but never touches options, perps or margin.
- **Problem:** prediction markets make you risk your whole stake on being right, and perps
  liquidate you. Options pay people for exactly these opinions, but the screens are built
  for traders.
- **Answer:** every call in Called It is a real PAYtience deal on Solana. A market maker
  pays you upfront for the call. Being right or wrong changes what you end with, never
  whether you were paid.

## 3. How a call maps to a PAYtience deal (no new contract)

| Call | PAYtience deal | You lock | Paid now | If it hits | If it misses |
|---|---|---|---|---|---|
| ⬇ **Dips to $X** by date | Buy Low (`buy_sol`) | USDC | reward in USDC | you buy the coin at $X | your USDC comes back |
| ⬆ **Rises to $X** by date | Sell High (`sell_sol`) | the coin | reward in USDC | you sell the coin at $X | your coin comes back |

"Hits" means the final price is **at or above** $X for a rise, **at or below** $X for a dip.
The reward is yours either way.

## 4. Wording rules (product copy)

The repo name says "no-loss". The app never does, because a dip call that hits can leave
you holding a coin worth less than you paid. Use these instead:

- ✅ "Get paid to call it." "No liquidations, ever." "The reward is yours either way."
  "You end with your money back, or the coin at your price."
- ✅ Every confirm screen shows the trade-off in one line, e.g. *"If SOL dips to $55 you
  buy SOL at $55, even if it keeps falling."*
- ❌ "no loss", "can't lose", "risk-free", "guaranteed".
- Never red/green for good/bad: a hit is not a win and a miss is not a loss.
  Dip = violet, rise = amber, reward = teal (from Hunch).
- Everything is **devnet test money**. A badge on every money screen says so.

## 5. Screens

Five tabs, in FOMO's order: Home, Search, Feed, Leaderboard, Profile.

1. **Home**
   - Your test balance (USDC on the device wallet) and **Get test USDC**, where FOMO has
     Deposit. Below it: what you've been paid upfront.
   - **Biggest payouts right now:** a strip of the open calls that paid the most.
   - **Coins people are calling:** each asset's live price and how many open calls say
     dip or rise. Chips filter by All, Crypto, Stocks (stocks, funds, metals) or
     Pre-IPO. Tap one to open its coin page.
2. **Search:** two tabs, *Coins* and *Callers*, each with one row of filters and a line
   saying how many match and how they're sorted.
   - Coins: All, Crypto, Stocks or Pre-IPO, most live calls first. Matches the symbol or
     the name ("tesla" finds TSLAon).
   - Callers: ranked by top paid, most calls or best hit rate. Matches name, handle or
     wallet address.
   - While typing, the tabs show their counts; if only the other tab matches, the empty
     state offers to switch. It only filters what is already loaded (no RPC calls).
3. **Feed**
   - Newest first. A **Following** on/off switch at the top right: off shows everyone.
   - A coin filter can come in from a link (`/feed?asset=SOL`).
   - Each row, like a trade in FOMO's feed: avatar, nickname, a violet *Dip* or amber
     *Rise* tag, when it was called, and a **Copy** button. Below: "SOL dips to $55",
     the end date, the time left or the result, and the upfront pay in teal.
2. **Call page** (`/c/<position address>`): the full card, a price-vs-target bar, outcomes
   in plain words, a Solana Explorer link, **Copy this call** and **Share**. This is the
   URL people paste into X or Telegram.
3. **Copy sheet:**
   - Amount chips ($25 / $100 / $250).
   - The original call snapped to what's quotable now: the same end date if it's still
     on offer, otherwise the nearest one; the nearest target on the live board.
   - "You get paid $X now" from the board, then a hold-to-confirm button. Holding asks
     for a firm quote, signs and sends.
   - Sprout cheers, coins rain (confetti), then a share card.
4. **Leaderboard:**
   - Three boards: *Traders* (callers ranked by what they were paid upfront, then by
     number of calls, with a hit rate by market price until final prices are posted,
     and a "Your rank" card), *Positions* (single calls ranked by upfront pay) and
     *Clans* (callers grouped by their nickname's animal, ranked by what members were
     paid; tap to list the members; a "You're in the Duck Clan" card).
   - Ranges: all time (the default), 30 days, 7 days and 24 hours, by when each call was
     made. Medals for the top three. A **Following** switch at the top right narrows all
     three boards to you and the callers you follow.
5. **Coin pages** (`/coin/<symbol>`, from Home and Search), laid out like FOMO's:
   - Price, change over the chosen range, and a chart from CoinGecko (1D, 1W, 1M, 3M,
     1Y) you can drag across to read any point. Dashed lines mark the nearest live dip
     and rise targets. Private companies have no market, so no chart; a coin whose
     market price doesn't match PAYtience's (PAXG is priced from the GLD fund) shows none.
   - Live calls, USD locked and paid upfront.
   - Tabs: *Holders* (callers with a live call on it, ranked by USD locked, with their
     share), *Feed* (every call on it) and *About* (what it is, where the price comes
     from, how dip and rise calls on it work, and its record).
   - Pinned at the bottom, like FOMO's Buy and Sell: **⬇ Dip** and **⬆ Rise**, which open
     the order screen. Above them, "Or copy the top call" opens the best-paying live call
     that isn't yours.
   - **Order screen** (`/trade/<symbol>?dir=dip|rise`): make your own call without
     copying anyone. Pick the side, the amount ($25, $50, $100), an end date and a target
     from the live board; each target shows how far it is from today's price and what it
     pays upfront. Then the same plan card, outcomes, test-money check and hold-to-send
     as the copy sheet.
6. **Profile** (yours) and **caller pages** (anyone's, at `/caller/<wallet>`), one layout:
   - Avatar, nickname, handle, wallet link and leaderboard rank.
   - Paid upfront, calls and hits.
   - **Profit & loss** graph over time, against just holding what each call locked: the
     upfront pay when a call is made, then, when a call that hit ends, what that outcome
     was worth at the final price. Live calls count their upfront pay only.
   - *Live* and *Ended* calls.
   - On your own profile: the device wallet's test USDC, SOL and coins, and **Get 1,000
     test USDC** (the PAYtience faucet, 1-hour cooldown).
   - On anyone else's: **Follow**, kept on the device.
7. **First launch:** three intro cards narrated by Sprout ("Call it" → "Get paid now" →
   "Copy the best callers"), then create the wallet and claim test money in one tap.

Stretch, only if time allows: make your own call from Hunch's price ladder.

## 6. Look and feel: fun, with a mascot

- **Mascot:** **Sprout**, PAYtience's mascot from `mobileapp-paytience` (`Sprout.tsx`,
  with moods, poses and props). It narrates the intro, says "Called it!" on hits,
  holds a coin when you're paid, has the sweat prop when a call is close to its
  target, and sleeps on empty states.
- **Style:** dark and dense, with layout patterns from social trading apps like FOMO:
  - a big balance on Home
  - compact feed rows with colored action tags
  - leaderboard time ranges with your rank
  - underlined tabs and a five-tab bar

  We borrow patterns only, not FOMO's name, art or wording. Colours: dip is violet, rise
  amber, the upfront reward teal, and never red or green. Fredoka is for the logo and big
  moments, Nunito for text. Sprout keeps its navy outline on the dark background.
- **Motion:** confetti or a coin shower on a copy, a pulsing countdown in the last hour,
  haptics on phone.
- **Desktop web:** the app shows in a phone-sized frame (Hunch's `PhoneFrame`).

## 7. Data: everything from chain plus the existing PAYtience API

No backend changes and no contract changes.

| Need | Source |
|---|---|
| All calls | `getProgramAccounts` on program `BeytdpJYSGP1oFRxEiBLkSRGuW6HW3Pk9dqSZCuSteQ9` (devnet), decoding `PositionAccount` and `AssetPosition` (decoder from `mobileapp-paytience/src/live/chain.ts`) |
| When a call was made | `blockTime` of the position account's oldest signature (`getSignaturesForAddress`), cached |
| Hit or miss | The posted settlement price when one exists. Otherwise the market price at the end date (as Hunch does), labelled "by market price · final price not posted yet". Settlement stays manual. |
| Nickname and avatar | derived from the wallet address (adjective + animal, e.g. "Brave Otter·3f"). No accounts, no database. |
| Live prices, quotes, assets | `api.paytience.app`: `/health`, `/board`, `/rfq` |
| Sending a call | build `open_position` / `open_asset_position` with the market maker as fee payer, sign with the device wallet, `POST /sign` (the market maker co-signs and broadcasts) |
| Test money | `api.paytience.app` `GET/POST /faucet` |
| Wallet | a devnet keypair made on the device (`mobileapp-paytience/src/live/wallet.ts`). Never mainnet. |

The market maker pays the transaction fee and the account rent (`payer = market_maker` in
`core`'s `open_position`), so a Dips call needs only test USDC.

**What's on chain today (devnet census, 8 Dec 10:45 ET):**
- 41 calls from 9 wallets, mostly our own test wallets
- 13 still open, 28 ended
- **none settled**, and no settlement prices posted
- 34 dips and 7 rises

So:
- hit or miss comes from the market price at the end date (above)
- the leaderboard ranks by rewards earned, then number of calls, with a market-price hit rate beside it
- before recording, we seed a few fresh calls from new test wallets, and the submission says so

## 8. Platform

- **Expo SDK 58 + Expo Router**, the same stack as Hunch.
- **Main demo:** the web build on Cloudflare Pages (one link, nothing to install), also
  runnable in Expo Go.

## 9. Built during the hackathon, and what's reused

The README lists, file by file, what is new (written 8 Dec 2026) and what was copied or
adapted from our earlier apps:
- from PAYtience Mobile: Sprout, the UI kit and theme, the API client, the transaction
  builder and the device wallet
- from Hunch: the phone frame, hold button, confetti and price-history helper

The PAYtience program, backend and market-maker desk predate the hackathon.
