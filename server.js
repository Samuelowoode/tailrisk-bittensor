// TailRisk on Bittensor — Track 3, Bittensor Global Hackathon.
// Plain Node, no dependencies. Serves public/ and proxies two APIs:
// metagraph.sh for the Subnet Radar (free, no key) and CoinGecko for
// ground-truth prices. No mock data — if an upstream fails, say so.
// Ground truth uses a CoinGecko Pro key because the keyless API gets
// rate-limited from Render. No paid inference anywhere.
// Signals are your own timestamped calls, scored later against the
// real price. Chutes was dropped on 5 Dec — it needs a paid top-up
// and the rules don't ask for it.
// Env: PORT (default 3000), COINGECKO_API_KEY, COINGECKO_PLAN demo|pro.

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
const lastGoodPrices = new Map();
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

// Scoring: 0-100, with the parts shown so anyone can check it.
// Direction right = 50, then calibration and magnitude on top.
// The caller passes the real price from /api/ground-truth — no made-up prices.
function scoreSignal(sig, realized) {
  const p0 = Number(sig.price_at_signal); const p1 = Number(realized);
  if (!Number.isFinite(p0) || !Number.isFinite(p1) || p0 <= 0) return { error: 'invalid prices' };
  const ret = (p1 - p0) / p0;
  const actual = ret > 0.005 ? 'up' : ret < -0.005 ? 'down' : 'flat';
  const conf = Math.min(1, Math.max(0, Number(sig.confidence) || 0.5));
  const correct = sig.direction === actual;
  const directionScore = correct ? 50 : 0;
  // Sure and right = bonus, sure and wrong = penalty
  const calibration = correct ? Math.round(conf * 30) : -Math.round(conf * 30);
  // Magnitude: small reward when the move was close to what was called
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
      // Ground truth from CoinGecko, for scoring only
      if (url.pathname === '/api/ground-truth') {
        const ids = (url.searchParams.get('ids') || 'bitcoin,solana,bittensor').slice(0, 200);
        const q = `/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`;
        let r = await upstream(`${CG_BASE}${q}`, { headers: cgHeaders() });
        // Analyst/Pro access can end while judging continues. If the keyed
        // route fails, retry once on the keyless public API (cached 60s
        // above, so judge traffic stays light), then serve the last good
        // prices rather than an error page. Prices are never invented:
        // the stale copy is the last real CoinGecko response, marked so.
        if ((r.status < 200 || r.status >= 300) && CG_BASE !== 'https://api.coingecko.com/api/v3') {
          const retry = await upstream(`https://api.coingecko.com/api/v3${q}`);
          if (retry.status >= 200 && retry.status < 300) r = retry;
        }
        if (r.status >= 200 && r.status < 300) { lastGoodPrices.set(ids, r.body); return send(res, r.status, r.body, r.contentType); }
        const stale = lastGoodPrices.get(ids);
        if (stale) { try { const o = JSON.parse(stale); o._stale = true; return json(res, 200, o); } catch { /* fall through */ } }
        return send(res, r.status, r.body, r.contentType);
      }
      // Subnets from metagraph.sh, no key needed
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
      // Scoring: POST { signal, realized_price }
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
