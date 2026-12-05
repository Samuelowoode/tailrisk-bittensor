# TailRisk on Bittensor — Track 3: Build with Bittensor Subnets

**2026 Bittensor Global Hackathon (HackQuest) · 27 Nov 2026 – 12 Jan 2027, 11:59 PM UTC+8 · $17,000 total, Track 3 $3,000**
**Builder:** Samuel (@Samlookkrypt on X, Samuelowoode on GitHub) · **Base:** TailRisk (Superteam Earn Long Tail, submitted 5 Dec 2026)

Decentralized trading signals, scored against reality. Instead of trusting one central AI API, TailRisk on Bittensor asks a decentralized LLM on **Chutes SN64**, timestamps the call, then scores it against delayed **CoinGecko ground truth**. A Subnet Radar (metagraph.sh) lets you pick which subnet to trust — and see why.

No mock data anywhere. If Chutes has no key, chat returns an honest 402. If CoinGecko fails, the UI shows the error.

## Disclosure (required by the rules)

This builds on TailRisk, the author's Superteam Earn entry (live at https://tailrisk-aygr.onrender.com/, repo https://github.com/Samuelowoode/tailrisk). All Bittensor code here — Chutes SN64 integration, metagraph.sh subnet radar, timestamped signal log, and the validation scoring in `server.js: scoreSignal` — is new code built during this hackathon. Judges should evaluate only that new work.

## What it does

1. **Subnet Radar** — live list from `GET https://api.metagraph.sh/api/v1/subnets` (keyless), filterable, with per-subnet detail + health + agent-catalog. Primary picks: SN64 Chutes (serverless inference), SN19 Nineteen (low-latency inference), SN8 Vanta (trading), SN6 forecasting.
2. **AI Signal Lab (SN64)** — OpenAI-compatible call to `https://llm.chutes.ai/v1/chat/completions` with `Authorization: Bearer cpk_...`. Model list is keyless at `GET /v1/models`. The model must return JSON only: direction / confidence / one-sentence reason. The signal, price at signal, model, and timestamp are saved in the browser.
3. **Validation** — `POST /api/validate` scores a signal once the horizon passes, using the realized CoinGecko price. Formula (auditable, in code):
   - Direction correct: **+50**, wrong: 0
   - Calibration: **±30 × confidence** — high-confidence wrong is penalised more than low-confidence wrong
   - Magnitude: **up to +20** for a correct call on a real move
   - Total 0–100. This is the anti-gaming core: see `PITCH.md`.

## How to run

Requires Node 18+ (developed on Node 24). No dependencies, no `npm install`.

```bash
node server.js
# TailRisk on Bittensor listening on http://localhost:3000
```

| Env var | Meaning |
|---|---|
| `PORT` | default 3000 |
| `CHUTES_API_KEY` | `cpk_...` from chutes.ai/signup — required for Signal Lab. Without it, models list works, chat returns 402 with instructions. |
| `COINGECKO_API_KEY` / `COINGECKO_PLAN` | Optional ground-truth key. Keyless public API works for BTC/SOL/TAO simple price. |
| `TAOSTATS_API_KEY` | Optional. Without it, use metagraph.sh routes. |

```bash
cp .env.example .env   # fill in CHUTES_API_KEY
```

Never commit a key: `.env` is git-ignored, keys are never logged or returned.

## API routes (all proxied, 60s cache)

| Route | Upstream |
|---|---|
| `GET /api/health` | local status |
| `GET /api/ground-truth?ids=bitcoin,solana,bittensor` | CoinGecko `/simple/price` |
| `GET /api/subnets` / `/api/subnets/{netuid}` / `/health` / `/agent-catalog` | `api.metagraph.sh/api/v1/...` |
| `GET /api/chutes/models` | `llm.chutes.ai/v1/models` (keyless) |
| `POST /api/chutes/chat` | `llm.chutes.ai/v1/chat/completions` (needs key) |
| `POST /api/validate` | local scoring, `{signal, realized_price}` |
| `GET /api/taostats/subnet?netuid=8` | `api.taostats.io` (needs key, optional) |

## Deployment

Render free plan, same as TailRisk: Start Command `node server.js`, Build Command `echo "no build needed"`, env vars `CHUTES_API_KEY` (+ optional CoinGecko). See `render.yaml` and `DEPLOY.md` in the TailRisk repo for the screenshot-by-screenshot flow that worked on 5 Dec.

## Files

- `server.js` — proxy + scoring
- `public/index.html` / `app.js` / `styles.css` — vanilla JS, no CDN
- `PITCH.md` — 1-page pitch, incentive design, GTM, roadmap to mainnet
- `PLAN-7-DAY.md` — 7-day prep plan Dec 6–12 + build sprint to Jan 12
- `SUBMISSION_CHECKLIST.md` — what to paste into HackQuest

## License

MIT
