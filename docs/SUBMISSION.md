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

- **Live demo:** LIVE_URL (Solana devnet, test money; tap "Get 1,000 test USDC", then
  copy any call)
- **GitHub:** https://github.com/PAYtienceOrg/socialapp-no-loss-prediction (make it
  public before submitting, or leave this link out)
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
- **A live social feed read straight from Solana.** Every call on the PAYtience program
  shows:
  - its caller, with a friendly nickname derived from the wallet
  - what it paid upfront, a live countdown, and how far the price still has to move
  - whether it hit
- **What the crowd is calling:** dips against rises for each asset.
- **Copy any call with one hold.**
  - Called It finds the same call, or the closest one open right now, on the live board.
  - It gets a firm quote and signs on your device.
  - The market maker co-signs and broadcasts, and you're paid straight away.
- **Share any call** as a link or a ready-made post on X. The link opens straight to
  that call, with a Copy button.
- **A leaderboard and caller pages**, ranked by what callers were paid, with hit rates.
- **Zero setup.** A devnet wallet is made on your device, and one tap gets test USDC.
  The market maker pays the fee and rent, so you need no SOL.

**Why Solana.**
- Every call is a program account on Solana, so the feed, hit rates and leaderboard
  come from public chain data, with no database to trust.
- A call opens in one transaction: the user signs, the market maker co-signs as fee
  payer, and the upfront USDC moves at the same moment.

**Built during the hackathon (8 Dec 2026).** New in this repo (the README lists it file by file):
- the social feed and crowd view read from chain
- copy trading against live PAYtience quotes, with snapping to the live board
- shareable call pages and posts for X
- the leaderboard and caller pages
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
2. **0:15–0:40.** The feed:
   - the stats (paid upfront, live calls, callers)
   - the crowd strip ("SOL: 12 dips, 0 rises")
   - a live countdown
   - the "Called it" filter, showing calls that hit
3. **0:40–1:20.** Copy a SOL dip call:
   - tap "Get 1,000 test USDC" and pick $100
   - see "You get paid $4.67 now" and the two outcomes
   - hold to call it
   - Sprout cheers, and the new call is in the feed; open it on Solana Explorer
4. **1:20–1:40.** Share the call: the link opens straight to that call's page with a
   Copy button.
5. **1:40–2:00.** The leaderboard and the close: "No liquidations. Paid either way.
   Built on Solana."
