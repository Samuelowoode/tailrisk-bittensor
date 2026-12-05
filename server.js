// TailRisk on Bittensor — Track 3: Build with Bittensor Subnets
// 2026 Bittensor Global Hackathon, HackQuest
// Dependency-free Node server (built-in http + fetch only), same pattern as TailRisk.
// Serves public/ and proxies Bittensor + CoinGecko (ground truth) under /api/*
// with 60s in-memory caching. No mock data — if an upstream fails, return honest error.
//
// Env:
//   PORT              default 3000
//   CHUTES_API_KEY    cpk_... from chutes.ai — required for /api/chutes/chat
//                     Without it, /api/chutes/models still works (keyless) and
//                     chat returns an honest 402. Never commit the key.
//   COINGECKO_API_KEY optional, COINGECKO_PLAN demo|pro — ground-truth prices
//   TAOSTATS_API_KEY  optional — enables /api/taostats/*, else use metagraph.sh
//
// Verified live 2026-12-05:
//   Chutes SN64: OpenAI-compatible, base https://llm.chutes.ai/v1
//     GET /models (keyless), POST /chat/completions (Bearer cpk_...)
//   metagraph.sh: GET https://api.metagraph.sh/api/v1/subnets
//     GET /api/v1/subnets/{netuid}, /health, /agent-catalog/{netuid}
//   CoinGecko: GET /simple/price (keyless public API)

'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT || 3000);
const CHUTES_KEY = (process.env.CHUTES_API_KEY || '').trim();
const CG_KEY = (process.env.COINGECKO_API_KEY || '').trim();
const CG_PLAN = (process.env.COINGECKO_PLAN || 'demo').trim().toLowerCase();
const TAO_KEY = (process.env.TAOSTATS_API_KEY || '').trim();

const CHUTES_BASE = 'https://llm.chutes.ai/v1';
const META_BASE = 'https://api.metagraph.sh/api/v1';
const CG_BASE = CG_PLAN === 'pro' ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3';
const TAO_BASE = 'https://api.taostats.io/api';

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
function clampInt(raw, fb, min, max) { const n = Number.parseInt(raw, 10); if (!Number.isFinite(n)) return fb; return Math.min(max, Math.max(min, n)); }

// --- Validation scoring (the incentive-design core, 30% of judging) ---
// Signal: { direction: 'up'|'down'|'flat', confidence 0..1, price_at_signal, horizon_hours }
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

    if (url.pathname === '/api/health') return json(res, 200, { ok: true, service: 'tailrisk-on-bittensor', track: 'Track 3 — Build with Bittensor Subnets', time: new Date().toISOString(), chutesConfigured: Boolean(CHUTES_KEY), coingeckoConfigured: Boolean(CG_KEY), taostatsConfigured: Boolean(TAO_KEY), cacheEntries: cache.size });

    if (url.pathname.startsWith('/api/')) {
      // Ground truth (CoinGecko) — used to score Bittensor signals, never invented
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
      // Chutes SN64 — model list keyless
      if (url.pathname === '/api/chutes/models') {
        const r = await upstream(`${CHUTES_BASE}/models`);
        return send(res, r.status, r.body, r.contentType);
      }
      // Chutes SN64 — chat completions, needs key
      if (url.pathname === '/api/chutes/chat' && req.method === 'POST') {
        if (!CHUTES_KEY) return json(res, 402, { error: 'requires_api_key', message: 'Chutes inference requires CHUTES_API_KEY (cpk_...) from chutes.ai. Set it in env vars — never in code. Model list at /api/chutes/models works without a key.' });
        let raw = ''; for await (const c of req) raw += c;
        let body; try { body = JSON.parse(raw || '{}'); } catch { return json(res, 400, { error: 'invalid_json' }); }
        const model = String(body.model || 'deepseek-ai/DeepSeek-V3.2-Exp').slice(0, 200);
        const messages = Array.isArray(body.messages) ? body.messages.slice(0, 10) : [{ role: 'user', content: 'Hello' }];
        const r = await upstream(`${CHUTES_BASE}/chat/completions`, { method: 'POST', noCache: true, headers: { 'Authorization': `Bearer ${CHUTES_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages, stream: false, max_tokens: 800, temperature: 0.2 }) });
        return send(res, r.status, r.body, r.contentType);
      }
      // TaoStats — optional, needs key
      if (url.pathname === '/api/taostats/subnet') {
        if (!TAO_KEY) return json(res, 402, { error: 'requires_api_key', message: 'TaoStats needs TAOSTATS_API_KEY. Use /api/subnets (metagraph.sh, keyless) instead.' });
        const netuid = clampInt(url.searchParams.get('netuid'), 8, 0, 1000);
        const r = await upstream(`${TAO_BASE}/subnet/latest/v1?netuid=${netuid}`, { headers: { 'X-API-Key': TAO_KEY } });
        return send(res, r.status, r.body, r.contentType);
      }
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
  console.log(`Chutes SN64: ${CHUTES_KEY ? 'key configured' : 'NOT configured — /api/chutes/chat will return 402, models list still works'}`);
  console.log(`CoinGecko ground truth: ${CG_KEY ? CG_PLAN : 'keyless public API'}`);
});
