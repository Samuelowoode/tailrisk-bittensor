# TailRisk on Bittensor — Track 3: Build with Bittensor Subnets

![TailRisk logo](public/logo.svg)

**2026 Bittensor Global Hackathon (HackQuest) · 27 Nov 2026 – 12 Jan 2027, 11:59 PM UTC+8 · $17,000 total, Track 3 $3,000**
**Builder:** Samuel (@Samlookkrypt on X, Samuelowoode on GitHub) · **Base:** TailRisk (Superteam Earn Long Tail, submitted 5 Dec 2026)

Decentralized trading signals, scored against reality. A Subnet Radar (metagraph.sh) lets you compare Bittensor subnets by health and callable APIs, pick one as the source for a timestamped signal, then score that signal against delayed **CoinGecko ground truth**. Ground truth uses a CoinGecko Pro key (Analyst key, free for the hackathon) because the keyless public API is rate-limited from Render. No paid AI inference is used, and none is required by the HackQuest rules.

No mock data anywhere. If an upstream fails, the UI shows the error.

## Disclosure (required by the rules)

This builds on TailRisk, the author's Superteam Earn entry (live at https://tailrisk-aygr.onrender.com/, repo https://github.com/Samuelowoode/tailrisk). All Bittensor code here — metagraph.sh subnet radar, timestamped signal log, and the validation scoring in `server.js: scoreSignal` — is new code built during this hackathon. Judges should evaluate only that new work.

Chutes SN64 was in an earlier draft of this repo and was removed on 5 Dec 2026: it needs a paid top-up and is not mentioned in the HackQuest rules. The stored Chutes key is not used by this project.

## What it does

1. **Subnet Radar** — live list from `GET https://api.metagraph.sh/api/v1/subnets` (keyless), filterable, with per-subnet detail + health + agent-catalog. Primary picks: SN64 Chutes (serverless inference), SN19 Nineteen (low-latency inference), SN8 Vanta (trading), SN6 forecasting.
2. **Signal Lab** — make your own directional call on BTC / SOL / TAO, attributed to a subnet from the Radar, timestamped with the live CoinGecko price at signal time. Or use the free, transparent 24h-momentum rule: up if the last 24h move is over +0.5%, down if under −0.5%, otherwise flat, confidence 0.6. The signal, price, source subnet, and timestamp are saved in the browser.
3. **Validation** — `POST /api/validate` scores a signal once the horizon passes, using the realized CoinGecko price. Formula (auditable, in code):
   - Direction correct: **+50**, wrong: 0
   - Calibration: **±30 × confidence** — high-confidence wrong is penalised more than low-confidence wrong
   - Magnitude: **up to +20** for a correct call on a real move
   - Total 0–100. This is the anti-gaming core: see `PITCH.md`.

## How to run

Requires Node 18+ (developed on Node 24). No dependencies, no `npm install`. Ground truth works keyless locally, or with `COINGECKO_API_KEY` + `COINGECKO_PLAN=pro` in Render env vars.

```bash
node server.js
# TailRisk on Bittensor listening on http://localhost:3000
```

| Env var | Meaning |
|---|---|
| `PORT` | default 3000 |
| `COINGECKO_API_KEY` / `COINGECKO_PLAN` | Optional ground-truth key. Keyless public API works for BTC/SOL/TAO simple price. |

Never commit a key: `.env` is git-ignored, keys are never logged or returned.

## API routes (all proxied, 60s cache)

| Route | Upstream |
|---|---|
| `GET /api/health` | local status |
| `GET /api/ground-truth?ids=bitcoin,solana,bittensor` | CoinGecko `/simple/price` |
| `GET /api/subnets` / `/api/subnets/{netuid}` / `/health` / `/agent-catalog` | `api.metagraph.sh/api/v1/...` |
| `POST /api/validate` | local scoring, `{signal, realized_price}` |

## Deployment

Render free plan, same as TailRisk: Start Command `node server.js`, Build Command `echo "no build needed"`, no env vars required. See `render.yaml`.

## Files

- `server.js` — proxy + scoring
- `public/index.html` / `app.js` / `styles.css` — vanilla JS, no CDN
- `PITCH.md` — 1-page pitch, incentive design, GTM, roadmap to mainnet
- `PLAN-7-DAY.md` — 7-day prep plan Dec 6–12 + build sprint to Jan 12
- `SUBMISSION_CHECKLIST.md` — what to paste into HackQuest

## License

MIT
