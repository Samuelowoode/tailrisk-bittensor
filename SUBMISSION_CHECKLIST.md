# Submission Checklist — HackQuest, 2026 Bittensor Global Hackathon

Deadline: **Jan 12, 2027, 11:59 PM UTC+8 (16:59 WAT)** · Team 1–5, one project per person · Prizes in USDC within 30 days, KYC required

- [x] Track selected: **Track 3 — Build with Bittensor Subnets**
- [x] **SUBMITTED on HackQuest 2026-12-07 21:49 WAT — "Successfully Submit Project" confirmation shown**
- [ ] Project name: **TailRisk on Bittensor**
- [ ] One-line pitch: *Decentralized trading signals you can check — pick a subnet in the Radar, make a timestamped call, CoinGecko ground truth scores it. No paid inference.*
- [ ] GitHub repo public, README with setup + disclosure (pre-existing TailRisk base, new Bittensor work only judged; Chutes removed 5 Dec 2026, not required by the rules)
- [x] Live prototype URL (Render): https://tailrisk-bittensor.onrender.com/
- [x] Demo video <3 min, unlisted YouTube, Samlookkrypt channel: https://youtube.com/watch?v=i3EXA0RaXh4 — 2:29, title "TailRisk on Bittensor — Decentralized signals, scored against reality (Bittensor Global Hackathon)"
- [ ] Pitch: PITCH.md pasted / deck linked
- [ ] Testnet NetUID: N/A for Track 3 (only Track 1)
- [ ] X handle: @Samlookkrypt
- [ ] Verified live before submitting: /api/health ok, /api/subnets loads, /api/ground-truth loads, one signal created and scored
- [ ] No keys in repo: check `git log`, `.env` ignored

## Paste-ready description
TailRisk on Bittensor (Track 3) turns Bittensor subnets into checkable trading signals, with no paid inference. A Subnet Radar from metagraph.sh lets users compare subnets by health and callable APIs, pick one as a signal source, then make a timestamped directional call on BTC/SOL/TAO — or use the free, transparent 24h-momentum rule — and score it 0–100 against delayed CoinGecko ground truth: direction 50, calibration ±30×confidence, magnitude up to 20, so overconfident wrong calls are penalised. Built on TailRisk, the author's live CoinGecko screener with risk panel and backtester; all Bittensor integration and scoring is new code for this hackathon.
