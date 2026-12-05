// TailRisk on Bittensor — frontend, vanilla JS, no CDN.
async function j(u, o) { const r = await fetch(u, o); const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = { raw: t }; } if (!r.ok) throw new Error(d.message || d.error || r.status); return d; }
const $ = id => document.getElementById(id);
const log = JSON.parse(localStorage.getItem('tb-signals') || '[]');
function renderLog() { $('log').innerHTML = log.map((s, i) => `<li>#${i + 1} ${s.asset} ${s.direction} @ $${s.price} conf ${s.confidence} — ${s.time} ${s.score != null ? `· score ${s.score}/100` : '· unscored'}</li>`).join('') || '<li>No signals yet.</li>'; }
renderLog();
fetch('/api/health').then(r => r.json()).then(h => { $('health').textContent = `Live: Chutes ${h.chutesConfigured ? 'key configured ✓' : 'no key — chat will show how to add one'} · CoinGecko ${h.coingeckoConfigured ? 'key' : 'keyless'} · ${h.time}`; }).catch(() => $('health').textContent = 'Health check failed — is the server running?');
fetch('/api/ground-truth?ids=bitcoin,solana,bittensor').then(r => r.json()).then(d => { $('groundTruth').textContent = 'Ground truth now — BTC $' + (d.bitcoin?.usd ?? '?') + ' (' + (d.bitcoin?.usd_24h_change ?? '?') + '% 24h) · SOL $' + (d.solana?.usd ?? '?') + ' · TAO $' + (d.bittensor?.usd ?? '?'); }).catch(() => {});
fetch('/api/chutes/models').then(r => r.json()).then(d => { const arr = d.data || []; $('model').innerHTML = arr.slice(0, 20).map(m => `<option>${m.id}</option>`).join('') || '<option>No models returned</option>'; }).catch(() => $('model').innerHTML = '<option>Models unavailable</option>');
$('loadSubnets').onclick = async () => {
  $('subnetStatus').textContent = 'Loading…';
  try {
    const d = await j('/api/subnets');
    const list = d.data?.subnets || d.data || [];
    window._subnets = Array.isArray(list) ? list : [];
    $('subnetStatus').textContent = window._subnets.length + ' subnets loaded from metagraph.sh';
    drawSubnets('');
  } catch (e) { $('subnetStatus').textContent = 'Failed: ' + e.message; }
};
$('subnetFilter').oninput = e => drawSubnets(e.target.value.toLowerCase());
function drawSubnets(f) {
  const rows = (window._subnets || []).filter(s => !f || JSON.stringify(s).toLowerCase().includes(f)).slice(0, 30);
  $('subnetRows').innerHTML = rows.map(s => `<tr><td>${s.netuid ?? s.id ?? '?'}</td><td>${s.name || s.title || '—'}</td><td>${(s.tags || s.categories || []).join(', ') || ''}</td><td><button onclick="detail(${s.netuid ?? s.id})">Detail</button></td></tr>`).join('') || '<tr><td colspan="4">No matches.</td></tr>';
}
window.detail = async (id) => { try { const d = await j('/api/subnets/' + id); $('subnetDetail').innerHTML = '<pre>' + JSON.stringify(d, null, 2).slice(0, 3000) + '</pre>'; } catch (e) { $('subnetDetail').textContent = 'Failed: ' + e.message; } };
$('askBtn').onclick = async () => {
  const asset = $('asset').value;
  $('signalOut').textContent = 'Asking Chutes SN64…';
  try {
    const gt = await j('/api/ground-truth?ids=' + asset);
    const price = gt[asset]?.usd;
    const prompt = `You are a trading analyst. Current ${asset.toUpperCase()} price is $${price}. Give ONLY JSON: {"direction":"up|down|flat","confidence":0.0-1.0,"reason":"one sentence"}. 24h horizon, no advice, no price target.`;
    const out = await j('/api/chutes/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: $('model').value, messages: [{ role: 'user', content: prompt }] }) });
    const text = out.choices?.[0]?.message?.content || JSON.stringify(out);
    $('signalOut').innerHTML = '<pre>' + text + '</pre><p>Price at signal: $' + price + ' — saved below. Score it in Step 3 after the horizon.</p>';
    let parsed = {}; try { parsed = JSON.parse(text.match(/\{[^}]+\}/)?.[0] || '{}'); } catch {}
    const sig = { asset, direction: parsed.direction || 'flat', confidence: parsed.confidence || 0.5, price, time: new Date().toISOString(), model: $('model').value };
    log.push(sig); localStorage.setItem('tb-signals', JSON.stringify(log)); renderLog();
    $('p0').value = price; $('dir').value = sig.direction; $('conf').value = sig.confidence;
  } catch (e) { $('signalOut').textContent = 'Failed: ' + e.message + ' — if this is a 402, add CHUTES_API_KEY in Render env vars (cpk_... from chutes.ai).'; }
};
$('scoreBtn').onclick = async () => {
  try {
    const out = await j('/api/validate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ signal: { direction: $('dir').value, confidence: +$('conf').value, price_at_signal: +$('p0').value }, realized_price: +$('p1').value }) });
    $('scoreOut').innerHTML = `<b>Score ${out.score}/100</b> — actual ${out.actual_direction}, realized ${out.realized_return_pct}% · direction ${out.components.direction} + calibration ${out.components.calibration} + magnitude ${out.components.magnitude}`;
    if (log.length) { log[log.length - 1].score = out.score; localStorage.setItem('tb-signals', JSON.stringify(log)); renderLog(); }
  } catch (e) { $('scoreOut').textContent = 'Failed: ' + e.message; }
};
$('clearLog').onclick = () => { localStorage.removeItem('tb-signals'); log.length = 0; renderLog(); };
