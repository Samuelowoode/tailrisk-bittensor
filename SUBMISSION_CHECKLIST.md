# Submission Checklist — HackQuest, 2026 Bittensor Global Hackathon

Deadline: **Jan 12, 2027, 11:59 PM UTC+8 (16:59 WAT)** · Team 1–5, one project per person · Prizes in USDC within 30 days, KYC required

- [ ] Track selected: **Track 3 — Build with Bittensor Subnets**
- [ ] Project name: **TailRisk on Bittensor**
- [ ] One-line pitch: *Decentralized trading signals you can check — SN64 makes a timestamped call, CoinGecko ground truth scores it.*
- [ ] GitHub repo public, README with setup + disclosure (pre-existing TailRisk base, new Bittensor work only judged)
- [ ] Live prototype URL (Render): ____________________
- [ ] Demo video <3 min, unlisted YouTube, Samlookkrypt channel: ____________________
- [ ] Pitch: PITCH.md pasted / deck linked
- [ ] Testnet NetUID: N/A for Track 3 (only Track 1)
- [ ] X handle: @Samlookkrypt
- [ ] Verified live before submitting: /api/health ok, /api/subnets loads, /api/chutes/models loads, one chat call works, one signal scored
- [ ] No keys in repo: check `git log`, `.env` ignored

## Paste-ready description
TailRisk on Bittensor (Track 3) turns decentralized AI into checkable trading signals. It asks an LLM on Chutes SN64 for a timestamped directional call on BTC/SOL/TAO, saves the call with price, model and time, then scores it 0–100 against delayed CoinGecko ground truth — direction 50, calibration ±30×confidence, magnitude up to 20 — so overconfident wrong calls are penalised. A Subnet Radar from metagraph.sh lets users compare SN64, SN19, SN8 and others by health and callable APIs. Built on TailRisk, the author's live CoinGecko screener with risk panel and backtester; all Bittensor integration and scoring is new code for this hackathon.
