# Hackathon submission

Solana Perps and Prediction Markets hackathon · Consumer: social and copy trading.
Paste the fields below into the submit form.

## Project name

Called It

## One-liner

A social prediction app where every call is a real options deal on Solana: you're paid
in USDC the moment you call, nothing can be liquidated, and you can copy any caller with
one hold.

## Links

- **Live demo:** https://calledit-app.pages.dev (Solana devnet, test money; tap "Get 1,000 test USDC", then
  copy any call)
- **GitHub:** https://github.com/PAYtienceOrg/socialapp-no-loss-prediction
- **Video:** optional

## Description

**The problem.** People have opinions about prices ("SOL dips to $55 this week"), but
acting on them means one of two bad options:
- a prediction market, where you risk the whole stake on being right
- a perp, which can liquidate you

Options pay people for exactly these opinions, but options screens are built for traders.

**What Called It does.**
- **Make a call**, like *⬇ SOL dips to $55 by Fri* or *⬆ NVDA rises to $200 by the
  19th*. A market maker pays you USDC upfront, in the same transaction.
  - If the call hits, the trade happens at your price: you buy the dip or sell the rise.
  - If it misses, you get back what you locked.
  - The reward is yours either way, and nothing can be liquidated.
- **Five tabs, laid out like the social trading apps people already use:** Home,
  Search, Feed, Leaderboard and Profile.
- **A live social feed read straight from Solana.** Every call on the PAYtience program
  shows:
  - its caller, with a friendly nickname derived from the wallet
  - whether it's a dip or a rise call
  - what it paid upfront
  - the time left, or whether it hit
- **Home** shows the biggest payouts right now and the coins people are calling, with
  dips against rises for each.
- **Coin pages** like FOMO's: a price chart you can drag across, with the crowd's
  nearest dip and rise targets drawn on it, then *Holders*, *Feed* and *About*, and
  Dip and Rise buttons to make your own call, plus a shortcut to copy the top call.
- **Make your own call, no copying:** pick Dip or Rise, an amount, an end date and a
  target from the live offers, each with its upfront pay, then hold to send.
- **Copy any call with one hold.**
  - Called It finds the same call, or the closest one open right now, on the live board.
  - It gets a firm quote and signs on your device.
  - The market maker co-signs and broadcasts, and you're paid straight away.
- **Share any call** as a link or a ready-made post on X. The link opens straight to
  that call, with a Copy button.
- **A leaderboard** of Traders, Positions and Clans (callers grouped by their animal),
  over all time, 30 days, 7 days or 24 hours, with hit rates.
- **A profit & loss graph** on every profile: upfront pay, plus how calls that hit
  ended, against just holding.
- **Caller pages you can follow.** Following gives you a feed of just those callers.
- **Search** for callers by name or wallet, and coins by symbol, with filters for coin
  groups and caller rankings.
- **Zero setup.** A devnet wallet is made on your device, and one tap gets test USDC.
  The market maker pays the fee and rent, so you need no SOL.

**Why Solana.**
- Every call is a program account on Solana, so the feed, hit rates and leaderboard
  come from public chain data, with no database to trust.
- A call opens in one transaction: the user signs, the market maker co-signs as fee
  payer, and the upfront USDC moves at the same moment.

**Built during the hackathon (8 Dec 2026).** New in this repo (the README lists it file by file):
- the dark five-tab app (Home, Search, Feed, Leaderboard, Profile)
- the social feed and crowd view read from chain
- copy trading against live PAYtience quotes, with snapping to the live board
- shareable call pages and posts for X
- the leaderboard, caller pages, following and search
- the device wallet flow and the mascot-led UI

**Existing work we built on (not part of this submission's scoring):**
- the PAYtience Solana program (devnet `BeytdpJYSGP1oFRxEiBLkSRGuW6HW3Pk9dqSZCuSteQ9`)
- the quote backend and market-maker desk
- files copied or adapted from our earlier apps, listed in the README:
  - from PAYtience Mobile: the Sprout mascot, UI kit and theme, API client, transaction
    builder and device wallet
  - from Hunch: the phone frame, hold button, confetti and price-history helper

**Honest notes.**
- It's devnet only, and all money is test money.
- Most early calls in the feed came from our own test wallets.
- Devnet has no posted settlement prices yet, so ended calls are judged by the market
  price at the end date, and the app says so.

## Demo video script (about 2 minutes, optional)

1. **0:00–0:15.** The intro: Sprout says "Call it, get paid right now, copy the best
   callers".
2. **0:15–0:40.** Home and the feed:
   - Home: the biggest payouts, and the coins people are calling ("SOL: 12 dips,
     0 rises"); tap SOL for its coin page: the chart with the crowd's dip target on it,
     and the Holders tab
   - the Feed: who called what, with the "Called it" filter showing calls that hit
3. **0:40–1:20.** Copy a call:
   - on Home, tap "Get test USDC"
   - open a WETH or stock call and keep $25
   - see "You get paid $0.76 now" and the two outcomes
   - hold to call it
   - Sprout cheers, and the new call is in the feed; open it on Solana Explorer
4. **1:20–1:40.** Share the call: the link opens straight to that call's page with a
   Copy button.
5. **1:40–2:00.** The leaderboard (Traders, then Clans), your profit & loss graph, follow
   a caller, and the
   close: "No liquidations. Paid either way. Built on Solana."
