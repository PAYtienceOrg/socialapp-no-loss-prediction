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

1. **Feed** (home tab)
   - **Crowd strip:** per asset, how the crowd is calling it right now ("SOL: 7 call a
     dip, 3 a rise"), from open calls on chain. Tap an asset to filter the feed.
   - **Cards**, three filters: *Live* (open, soonest ending first), *Just called* (newest
     first), *Called it* (ended and hit).
   - Each card: caller's nickname and avatar, "⬇ SOL dips to $55 by Fri", "got paid
     $4.10 upfront", live countdown, how far the price is from the target, and a
     **Copy** button.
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
4. **Leaderboard:** callers ranked by total rewards earned, then by number of calls, with
   a hit rate (by market price until final prices are posted). Tap a caller to see their
   calls.
5. **Me:**
   - The device wallet, with test USDC and SOL balances.
   - **Get test money** (the PAYtience faucet: 1,000 test USDC, test coins, a little SOL;
     1-hour cooldown).
   - My calls, live and ended.
6. **First launch:** three intro cards narrated by Sprout ("Call it" → "Get paid now" →
   "Copy the best callers"), then create the wallet and claim test money in one tap.

Stretch, only if time allows: make your own call from Hunch's price ladder; follow a
caller (stored on the device).

## 6. Look and feel: fun, with a mascot

- **Mascot:** **Sprout**, PAYtience's mascot from `mobileapp-paytience` (`Sprout.tsx`,
  with moods, poses and props). It narrates the intro, says "Called it!" on hits,
  holds a coin when you're paid, has the sweat prop when a call is close to its
  target, and sleeps on empty states.
- **Style:** the PAYtience sticker look from the mobile app. Navy ink outlines, hard
  offset shadows, a sky gradient world, smiley gold coins, Fredoka headlines, Nunito
  body text.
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
