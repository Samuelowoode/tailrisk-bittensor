# 7-Day Preparation Plan — Dec 6–12, 2026
## Then build sprint Dec 13 – Jan 12, 2027 (deadline Jan 12, 11:59 PM UTC+8 = 16:59 WAT)

Based on the HackQuest Bittensor Learning Path + Co-Learning Camp: Foundations → Tooling → Core Subnets → Wallets & Miner Setup → Running a Miner → Showcase.

### Day 1 — Sun Dec 6: Foundations (2h)
- Read this README + PITCH.md. Watch the Bittensor intro on the HackQuest page.
- Learn: Subtensor, subnets as marketplaces, miners supply / validators assess / TAO rewards.
- Decide: Track 3 (this repo). Do NOT switch to Track 1 unless you start testnet that same week — new subnets are inactive ~1 week after registration.
- Done when: you can explain in one sentence why SN64 beats a central API.

### Day 2 — Mon Dec 7: Tooling (2–3h)
- Install Python 3.10–3.12, Node 18+, `btcli` (latest). Create wallets: `btcli wallet new_coldkey --wallet.name owner` (+ miner/validator if you later try Track 1).
- Join Bittensor Discord, ask for test TAO in #testnet-faucet if needed.
- Sign up at chutes.ai, create a `cpk_...` key, put it in `.env` only — never in code/chat.
- Done when: `node server.js` runs, `/api/health` says ok, `/api/chutes/models` lists models.

### Day 3 — Tue Dec 8: Explore subnets (2h)
- Use the Subnet Radar in this app + https://api.metagraph.sh/api/v1/subnets and https://api.metagraph.sh/api/v1/agent-catalog/8
- Compare SN64 Chutes, SN19 Nineteen, SN8 Vanta on: callable API? health? cost? latency?
- Test one Chutes chat call from the Signal Lab for BTC, save the signal.
- Done when: you have 3 candidate subnets written down with a reason for each.

### Day 4 — Wed Dec 9: Prototype core (3h) — already half done
- This repo IS Day 4. Run it, click through Radar → Signal Lab → Validation.
- Score your Day 3 signal with the real CoinGecko price. Note where the UI confuses you — fix that first.
- Done when: one full loop works end-to-end on localhost.

### Day 5 — Thu Dec 10: Incentive + pitch (2h)
- Read PITCH.md, challenge the scoring: is ±30 calibration enough? Would you game it?
- Write your 1-page pitch in your own words. Record a 60-second practice walkthrough on your phone.
- Done when: you can pitch it without notes.

### Day 6 — Fri Dec 11: Deploy + video practice (2–3h)
- Deploy to Render free: Start `node server.js`, Build `echo "no build needed"`, env `CHUTES_API_KEY`.
- Verify live: `/api/health`, models list, one chat call, ground truth.
- Record a <3 min demo on the live link (same flow as TailRisk: warm the cache first).
- Done when: live URL works from your phone, not just localhost.

### Day 7 — Sat Dec 12: Submission dry-run (2h)
- Follow SUBMISSION_CHECKLIST.md. README disclosure, repo public, demo video unlisted on YouTube (Samlookkrypt channel).
- Done when: you could submit today and it would pass intake.

### Build sprint Dec 13 – Jan 12
- Week 1: multi-model comparison (2–3 Chutes models head-to-head), leaderboard page.
- Week 2: add SN8 / SN6 as second signal source, 24h scoring job.
- Week 3: polish, video re-record, pitch deck, submit early — don't wait for Jan 12.
- Buffer: Render free tier sleeps — warm it before recording / demoing to judges.
