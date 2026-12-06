# TailRisk on Bittensor — Pitch (Track 3)

## One line
Decentralized trading signals you can check — pick a Bittensor subnet in the Radar, make a timestamped call, CoinGecko ground truth scores it later, and overconfident wrong calls lose more than timid ones. No paid inference.

## Problem
Traders get a confident answer from a central AI API with no audit trail. If the signal was wrong, there is no score, no timestamp, no penalty. Central inference is also a single point of failure and pricing power — and paid inference adds a bill before the first demo.

## Solution
1. **Pick from the Radar:** metagraph.sh lists live Bittensor subnets with health and callable APIs. Users compare SN64, SN19, SN8, SN6 and others, and choose a source instead of trusting one provider.
2. **Timestamp everything:** every signal is saved with asset, price at signal, source subnet, confidence, and time. A free 24h-momentum rule is offered as a transparent, repeatable baseline.
3. **Score against delayed ground truth:** after the horizon (1h demo / 24h real), the realized CoinGecko price scores the signal 0–100.

## Incentive mechanism design (30% of judging — the core)
- **Direction:** +50 if correct, 0 if wrong. Flat is a real prediction, not a dodge: a move <0.5% counts as flat.
- **Calibration:** ±30 × confidence. A 0.9-confidence wrong call loses 27 points; a 0.5-confidence wrong call loses 15. This punishes bluffing, which is how signal providers game leaderboards.
- **Magnitude:** up to +20 for a correct call on a real move, so lucky flat calls don't top the board.
- **Anti-gaming:** scores are only counted after the horizon, from an external price source the signal-maker doesn't control. No editing after the fact — the log is timestamped in the browser and, in the roadmap, hashed on-chain.
- **Why Bittensor, not a central API (10% suitability):** distributed competition produces a better commodity — multiple subnets competing on latency, accuracy, and cost, with an auditable quality signal — than a single provider. If one subnet degrades, the Radar lets users switch sources without rewriting the app.

## Market (15%)
Target: retail / pro-sumer crypto traders who already use screeners and backtesters (TailRisk's existing users), and subnet-curious builders who want a scored leaderboard. Differentiator: TailRisk already proved the screener + risk + backtester loop live on 5 Dec 2026; this adds the decentralized, scored layer no central screener has — at zero inference cost.

## Technical execution (25%)
Working prototype in this repo: Node, no dependencies, live metagraph.sh Radar, CoinGecko ground truth, scoring in code and UI. No top-up, no per-token bill. Deployable to Render free in minutes.

## Scalability & sustainability (10%)
No subnet to maintain, no emissions dependency, no inference bill. Revenue path: freemium scored-signal leaderboard, API access to validated signals, affiliate / pro tier. The Radar is a free public API and ground truth uses the CoinGecko Analyst key, free for the hackathon.

## Go-to-market (10%)
1. Ship the Track 3 demo + video by late Dec, post from @Samlookkrypt with the live Render link.
2. Publish the scored leaderboard weekly — the scoreboard is the marketing.
3. Add SN8 Vanta / SN6 forecasting as second and third signal sources, compare them head-to-head.
4. Roadmap to mainnet: on-chain signal hash, multi-subnet routing, paid API. Paid inference (e.g. Chutes SN64) can be added later as an optional source — it was deliberately left out now because it needs a top-up and the HackQuest rules do not require it.

## What to show judges in 60 seconds
Radar → pick a subnet → create a timestamped signal (or use 24h momentum) → see it in the log → enter realized price → score 0–100, with the calibration penalty visible.
