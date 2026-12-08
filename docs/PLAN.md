# Called It: build plan

Deadline: **Tuesday 8 Dec 2026, 4:00pm ET = Wednesday 9 Dec, 5:00am (+08)**.
Target: submitted by **3:30pm ET**, leaving 30 minutes of buffer.

Each task ends with lint and typecheck clean (`npx expo lint`, `npx tsc --noEmit`) and a
commit.

## Timeline

| ET | +08 | Task | Done when |
|---|---|---|---|
| 10:45–11:00 | 23:45–00:00 | **0. Docs** (this file, SPEC, SUBMISSION) | committed |
| 11:00–11:10 | 00:00–00:10 | **0b. Prove the trade path.** `/health` shows 13 sign rejections against 8 signs, so first run one devnet RFQ → sign → `/sign` against `api.paytience.app` with a fresh test wallet | a new position on devnet, or a known reason it fails |
| 11:10–11:30 | 00:10–00:30 | **1. Scaffold.** Expo SDK 58 app from Hunch's skeleton; Sprout, theme and fonts from the mobile app; tabs Feed / Leaders / Me; `PhoneFrame` on desktop | `npx expo start --web` shows three tabs, with Sprout on Feed |
| 11:30–12:30 | 00:30–01:30 | **2. Live feed.** Decode every position on devnet, call time, settlement prices, nickname and avatar, cards, the three filters, the crowd strip | the feed shows the ~40 real devnet calls with correct asset, target, date, reward and status |
| 12:30–13:30 | 01:30–02:30 | **3. Wallet and copy.** Device wallet, faucet, balances, copy sheet (snap to board → RFQ → build → sign → `/sign`), confetti | **one real copied call lands on devnet**, with an Explorer link, and appears at the top of the feed |
| 13:30–14:00 | 02:30–03:00 | **4. Call page, share and leaderboard.** The `/c/<address>` route, share card image and link, leaderboard and caller page | a pasted `/c/…` link opens that call; the leaderboard ranks wallets |
| 14:00–14:30 | 03:00–03:30 | **5. Polish and deploy.** Intro cards, empty and error states (calm copy from the mobile app's `friendly()`), web export, Cloudflare Pages deploy (**needs your OK**) | the live URL works in a fresh browser: claim test money, copy a call |
| 14:30–15:15 | 03:30–04:15 | **6. Demo video and submission.** You record about 2 minutes from the script in SUBMISSION.md; I finish the text; you submit | the submission is in, with GitHub, live demo and video links |
| 15:15–16:00 | 04:15–05:00 | buffer | |

## Cut order if we fall behind

1. Crowd strip (keep the feed cards).
2. Leaderboard and caller page.
3. Share card image (keep the share link).
4. Intro cards (keep a one-screen welcome from Sprout).

**Never cut:** the live feed, and one real copied call on devnet. Those are the
end-to-end demo the judges score.

## Risks

| Risk | Fallback |
|---|---|
| Public devnet RPC rate limits on `getProgramAccounts` or signatures | cache, batch signature lookups 10 at a time, set `EXPO_PUBLIC_SOLANA_RPC` to a free Helius devnet key (hackathon perk) |
| The market maker desk is offline or the board is empty | the feed still works (read-only); copy shows Sprout napping with "Partners are napping"; check `/health` before recording |
| Faucet cooldown (1 h per wallet) during testing | test with two device wallets; the demo uses a fresh one |
| A web wallet signing problem in the browser | the device wallet signs locally with `@solana/web3.js`, the same code the mobile app runs on web |
| No call is settled on devnet, and there are only 9 wallets | hit or miss by market price at the end date, labelled as such; seed a few calls from fresh test wallets and say so; the demo focuses on Live and Copy |

## Needs your OK or action

- [ ] Create the GitHub repo `PAYtienceOrg/Socialapp-no-loss-prediction` (sign in to
  GitHub in the browser pane, or create it yourself), then I push.
- [ ] Make the repo **public** before submitting, if you want judges to read the code.
  Otherwise submit the live demo and video links only.
- [ ] Deploy to Cloudflare Pages (new project `calledit`).
- [ ] Register on the hackathon site and file a draft now (title and one-liner from
  SUBMISSION.md), then press Submit by 3:30pm ET (4:30am +08).
- [ ] Optional: record the demo video. The rules need only one link, so the live demo
  plus GitHub is enough.
