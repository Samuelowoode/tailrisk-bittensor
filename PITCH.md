# TailRisk on Bittensor — Pitch (Track 3)

## One line
Decentralized trading signals you can check — an LLM on Bittensor SN64 makes a timestamped call, CoinGecko ground truth scores it later, and overconfident wrong calls lose more than timid ones.

## Problem
Traders pay a central AI API and get a confident answer with no audit trail. If the model was wrong, there is no score, no timestamp, no penalty. Central inference is also a single point of failure and pricing power.

## Solution
1. **Ask decentralized:** Chutes SN64 — independent GPU miners compete to serve open models. Validators reward latency, accuracy, and cost, so quality is priced in, not asserted.
2. **Timestamp everything:** every signal is saved with asset, price at signal, model, confidence, and time.
3. **Score against delayed ground truth:** after the horizon (1h demo / 24h real), the realized CoinGecko price scores the signal 0–100.

## Incentive mechanism design (30% of judging — the core)
- **Direction:** +50 if correct, 0 if wrong. Flat is a real prediction, not a dodge: a move <0.5% counts as flat.
- **Calibration:** ±30 × confidence. A 0.9-confidence wrong call loses 27 points; a 0.5-confidence wrong call loses 15. This punishes bluffing, which is how signal providers game leaderboards.
- **Magnitude:** up to +20 for a correct call on a real move, so lucky flat calls don't top the board.
- **Anti-gaming:** scores are only counted after the horizon, from an external price source the signal-maker doesn't control. No editing after the fact — the log is timestamped in the browser and, in the roadmap, hashed on-chain.
- **Why Bittensor, not a central API (10% suitability):** distributed competition produces a better commodity — cheaper, faster inference with an auditable quality signal — than a single provider. If SN64 degrades, the Radar lets users switch to SN19 or another inference subnet without rewriting the app.

## Market (15%)
Target: retail / pro-sumer crypto traders who already use screeners and backtesters (TailRisk's existing users), and subnet-curious builders who want a scored leaderboard. Differentiator: TailRisk already proved the screener + risk + backtester loop live on 5 Dec 2026; this adds the decentralized, scored layer no central screener has.

## Technical execution (25%)
Working prototype in this repo: Node, no dependencies, live metagraph.sh + Chutes models list keyless, Chutes chat with key, CoinGecko ground truth, scoring in code and UI. Deployable to Render free in minutes.

## Scalability & sustainability (10%)
No subnet to maintain, no emissions dependency. Revenue path: freemium scored-signal leaderboard, API access to validated signals, affiliate / pro tier. Costs scale with Chutes per-token pricing, which is transparent from `GET /v1/models`.

## Go-to-market (10%)
1. Ship the Track 3 demo + video by late Dec, post from @Samlookkrypt with the live Render link.
2. Publish the scored leaderboard weekly — the scoreboard is the marketing.
3. Add SN8 Vanta / SN6 forecasting as second and third signal sources, compare them head-to-head.
4. Roadmap to mainnet: on-chain signal hash, multi-subnet routing, paid API.

## What to show judges in 60 seconds
Radar → pick SN64 → ask for BTC signal → see timestamped log → enter realized price → score 0–100, with the calibration penalty visible.
