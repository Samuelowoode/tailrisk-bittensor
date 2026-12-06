// TailRisk on Bittensor — Track 3: Build with Bittensor Subnets
// 2026 Bittensor Global Hackathon, HackQuest
// Dependency-free Node server (built-in http + fetch only), same pattern as TailRisk.
// Serves public/ and proxies Bittensor + CoinGecko (ground truth) under /api/*
// with 60s in-memory caching. No mock data — if an upstream fails, return honest error.
//
// Cost: no paid inference. Subnet Radar is keyless and public:
//   Subnet Radar: metagraph.sh (https://api.metagraph.sh/api/v1)
//   Ground truth: CoinGecko Pro API with COINGECKO_API_KEY (Analyst key,
//   free for the hackathon). Keyless public API works too, but Render IPs
//   hit its rate limit - that is why the key was added 2026-12-06.
// Signals are the user's own timestamped calls, attributed to a chosen
// subnet, and scored later against CoinGecko ground truth. No paid AI
// inference is used. Chutes SN64 was removed 2026-12-05 by choice — it
// needs a paid top-up and is not required by the HackQuest rules.
//
// Env:
//   PORT              default 3000
//   COINGECKO_API_KEY optional, COINGECKO_PLAN demo|pro — ground-truth prices
//                     Keyless public API works for BTC/SOL/TAO simple price.
//
// Verified live 2026-12-05:
//   metagraph.sh: GET https://api.metagraph.sh/api/v1/subnets
//     GET /api/v1/subnets/{netuid}, /health, /agent-catalog/{netuid}
//   CoinGecko: GET /simple/price (keyless public API)

'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT || 3000);
const CG_KEY = (process.env.COINGECKO_API_KEY || '').trim();
const CG_PLAN = (process.env.COINGECKO_PLAN || 'demo').trim().toLowerCase();

const META_BASE = 'https://api.metagraph.sh/api/v1';
const CG_BASE = CG_PLAN === 'pro' ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3';

const PUBLIC_DIR = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };

const cache = new Map();
function cacheGet(k) { const h = cache.get(k); if (!h) return null; if (Date.now() > h.expires) { cache.delete(k); return null; } return h; }
function cacheSet(k, status, body, ct) { cache.set(k, { expires: Date.now() + (status >= 200 && status < 300 ? 60_000 : 15_000), status, body, contentType: ct }); }

async function upstream(url, opts = {}) {
  const cached = cacheGet(url + JSON.stringify(opts.body || ''));
  if (cached && !opts.noCache) return { ...cached, fromCache: true };
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 15000);
  try {
    const res = await fetch(url, { signal: c.signal, method: opts.method || 'GET', headers: { Accept: 'application/json', ...(opts.headers || {}) }, body: opts.body });
    const body = await res.text();
    const ct = res.headers.get('content-type') || 'application/json';
    if (!opts.noCache) cacheSet(url + JSON.stringify(opts.body || ''), res.status, body, ct);
    return { status: res.status, body, contentType: ct, fromCache: false };
  } catch (e) {
    return { status: 502, body: JSON.stringify({ error: 'upstream_unreachable', message: e.name === 'AbortError' ? 'request timed out' : e.message, upstream: url }), contentType: 'application/json; charset=utf-8', fromCache: false };
  } finally { clearTimeout(t); }
}

function cgHeaders() { if (!CG_KEY) return {}; return CG_PLAN === 'pro' ? { 'x-cg-pro-api-key': CG_KEY } : { 'x-cg-demo-api-key': CG_KEY }; }
function send(res, status, body, ct) { res.writeHead(status, { 'Content-Type': ct, 'Cache-Control': 'no-store' }); res.end(body); }
function json(res, status, obj) { send(res, status, JSON.stringify(obj), 'application/json; charset=utf-8'); }

// --- Validation scoring (the incentive-design core, 30% of judging) ---
// Signal: { direction: 'up'|'down'|'flat', confidence 0..1, price_at_signal, horizon_hours, source }
// Realized: price at horizon. Score = direction correct? + calibration - overconfidence penalty.
// Returns 0..100, plus components so judges can audit it. No invented prices —
// caller must supply realized price from CoinGecko /api/ground-truth.
function scoreSignal(sig, realized) {
  const p0 = Number(sig.price_at_signal); const p1 = Number(realized);
  if (!Number.isFinite(p0) || !Number.isFinite(p1) || p0 <= 0) return { error: 'invalid prices' };
  const ret = (p1 - p0) / p0;
  const actual = ret > 0.005 ? 'up' : ret < -0.005 ? 'down' : 'flat';
  const conf = Math.min(1, Math.max(0, Number(sig.confidence) || 0.5));
  const correct = sig.direction === actual;
  const directionScore = correct ? 50 : 0;
  // Calibration: high confidence + correct = bonus, high confidence + wrong = penalty
  const calibration = correct ? Math.round(conf * 30) : -Math.round(conf * 30);
  // Magnitude: did the move match the expected size? Small reward for close call.
  const magnitudeScore = correct ? Math.min(20, Math.round(Math.abs(ret) * 200)) : 0;
  const total = Math.max(0, Math.min(100, directionScore + calibration + magnitudeScore));
  return { score: total, actual_direction: actual, realized_return_pct: +(ret * 100).toFixed(2), correct, components: { direction: directionScore, calibration, magnitude: magnitudeScore }, scored_at: new Date().toISOString() };
}

function serveStatic(req, res) {
  let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (p === '/') p = '/index.html';
  const fp = path.normalize(path.join(PUBLIC_DIR, p));
  if (!fp.startsWith(PUBLIC_DIR)) return send(res, 403, 'Forbidden', 'text/plain');
  fs.readFile(fp, (err, data) => { if (err) return send(res, 404, 'Not found', 'text/plain'); send(res, 200, data, MIME[path.extname(fp)] || 'application/octet-stream'); });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/api/health') return json(res, 200, { ok: true, service: 'tailrisk-on-bittensor', track: 'Track 3 — Build with Bittensor Subnets', time: new Date().toISOString(), keysRequired: false, cost: 'no paid inference - keyless metagraph.sh Radar + CoinGecko Pro key for ground truth', coingeckoConfigured: Boolean(CG_KEY), cacheEntries: cache.size });

    if (url.pathname.startsWith('/api/')) {
      // Ground truth (CoinGecko) — used to score signals, never invented
      if (url.pathname === '/api/ground-truth') {
        const ids = (url.searchParams.get('ids') || 'bitcoin,solana,bittensor').slice(0, 200);
        const r = await upstream(`${CG_BASE}/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`, { headers: cgHeaders() });
        return send(res, r.status, r.body, r.contentType);
      }
      // Subnet registry — metagraph.sh (keyless, public)
      if (url.pathname === '/api/subnets') {
        const r = await upstream(`${META_BASE}/subnets`);
        return send(res, r.status, r.body, r.contentType);
      }
      const mSub = url.pathname.match(/^\/api\/subnets\/(\d+)$/);
      if (mSub) { const r = await upstream(`${META_BASE}/subnets/${mSub[1]}`); return send(res, r.status, r.body, r.contentType); }
      const mHealth = url.pathname.match(/^\/api\/subnets\/(\d+)\/health$/);
      if (mHealth) { const r = await upstream(`${META_BASE}/subnets/${mHealth[1]}/health`); return send(res, r.status, r.body, r.contentType); }
      const mCat = url.pathname.match(/^\/api\/subnets\/(\d+)\/agent-catalog$/);
      if (mCat) { const r = await upstream(`${META_BASE}/agent-catalog/${mCat[1]}`); return send(res, r.status, r.body, r.contentType); }
      // Scoring — POST { signal, realized_price }
      if (url.pathname === '/api/validate' && req.method === 'POST') {
        let raw = ''; for await (const c of req) raw += c;
        let body; try { body = JSON.parse(raw || '{}'); } catch { return json(res, 400, { error: 'invalid_json' }); }
        const out = scoreSignal(body.signal || {}, body.realized_price);
        if (out.error) return json(res, 400, out);
        return json(res, 200, out);
      }
      return json(res, 404, { error: 'unknown_api_route', path: url.pathname });
    }

    if (req.method !== 'GET') return send(res, 405, 'Method not allowed', 'text/plain');
    return serveStatic(req, res);
  } catch (e) { console.error(e); return json(res, 500, { error: 'server_error', message: e.message }); }
});

server.listen(PORT, () => {
  console.log(`TailRisk on Bittensor listening on http://localhost:${PORT}`);
  console.log(`Subnet Radar: metagraph.sh (keyless). Ground truth: ${CG_KEY ? 'CoinGecko ' + CG_PLAN + ' key' : 'CoinGecko keyless public API'}. No paid inference.`);
});
