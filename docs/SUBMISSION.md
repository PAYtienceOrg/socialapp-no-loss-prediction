# Hackathon submission draft

Solana Perps and Prediction Markets hackathon · Consumer: social and copy trading.
Finalise the links after deploying.

## Title

**Called It: get paid to call it, and copy the callers who are right**

## One-liner

A social prediction app where every call is a real options deal on Solana: you're paid in
USDC the moment you call, there are no liquidations, and you can copy any caller in one tap.

## Description

**The problem.** Prediction markets make you stake everything on being right, and perps
liquidate you. Most people with a price opinion ("SOL dips to $55 this week") have no
simple, social way to act on it.

**What Called It does.**
- You make a call, like *SOL dips to $55 by Friday* or *NVDA rises to $200 by the 19th*,
  and a market maker pays you in USDC upfront, in the same transaction.
- If the call hits, the trade happens at your price: you buy the dip or sell the rise.
  If it misses, you get back what you locked.
- The reward is yours either way, and nothing can be liquidated.
- The feed shows real calls from Solana as they happen, and what the crowd is calling
  on each asset. A leaderboard ranks callers by calls that hit.
- Any call can be copied in one tap, or shared as a link that opens straight into the
  copy screen.

**Why Solana.**
- Every call is a program account on Solana, so the feed, the hit rates and the
  leaderboard come from public chain data, with no database to trust.
- A call opens in one transaction: the market maker co-signs and pays the fee and rent,
  so a dip call needs only USDC.
- The feed is from devnet, where most early calls came from our own test wallets.

**Built during the hackathon (8 Dec 2026).** This repo is new:
- the social feed and crowd view read from chain
- copy trading against live PAYtience quotes
- call pages with shareable links and share cards
- the leaderboard
- the intro and the fun, mascot-led UI

**Existing work we built on (not part of this submission's scoring):**
- the PAYtience Solana program (devnet `BeytdpJYSGP1oFRxEiBLkSRGuW6HW3Pk9dqSZCuSteQ9`)
- the quote backend and market-maker desk
- components adapted from our earlier prototypes: the Sprout mascot, theme, transaction
  builder and device wallet from PAYtience Mobile, and formatting and share code from
  Hunch

**Devnet only.** All money in the app is test money from a built-in faucet.

## Links

- Live demo: placeholder `https://calledit.pages.dev` (the real URL comes from the deploy)
- GitHub: `https://github.com/PAYtienceOrg/Socialapp-no-loss-prediction` (public before
  submitting?)
- Video: optional (the rules need only one link)

## Demo video script (about 2 minutes)

1. **0:00–0:15.** Sprout's intro: "Got a hunch about a price? Call it, and get paid now."
2. **0:15–0:40.** The feed: real calls on Solana devnet, the crowd strip ("7 call a SOL
   dip"), a live countdown, and the "Called it" filter showing calls that hit by market
   price.
3. **0:40–1:20.** Tap **Copy** on a SOL dip call. Pick $100, see "you get paid $X now",
   then hold to confirm. Sprout cheers, coins rain, and the new call appears at the top
   of the feed. Open it on Solana Explorer.
4. **1:20–1:40.** Share the call: show the share card and the link opening straight into
   the copy screen.
5. **1:40–2:00.** The leaderboard and the close: "No liquidations, ever. Paid either
   way. Built on Solana."
