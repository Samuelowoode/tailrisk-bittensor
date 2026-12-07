// TailRisk on Bittensor — frontend, vanilla JS, no CDN. No paid inference.
async function j(u, o) { const r = await fetch(u, o); const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = { raw: t }; } if (!r.ok) throw new Error(d.message || d.error || r.status); return d; }
const $ = id => document.getElementById(id);
const log = JSON.parse(localStorage.getItem('tb-signals') || '[]');
function renderLog() { $('log').innerHTML = log.map((s, i) => `<li>#${i + 1} ${s.asset} ${s.direction} @ $${s.price} conf ${s.confidence} — ${s.source || ''} · ${s.time} ${s.score != null ? `· score ${s.score}/100` : '· unscored'}</li>`).join('') || '<li>No signals yet.</li>'; }
renderLog();
fetch('/api/health').then(r => r.json()).then(h => { $('health').textContent = `Live: Subnet Radar metagraph.sh · CoinGecko ${h.coingeckoConfigured ? 'Pro key' : 'keyless'} · no paid inference · ${h.time}`; }).catch(() => $('health').textContent = 'Health check failed — is the server running?');
fetch('/api/ground-truth?ids=bitcoin,solana,bittensor').then(r => r.json()).then(d => { $('groundTruth').textContent = 'Ground truth now — BTC $' + (d.bitcoin?.usd ?? '?') + ' (' + (d.bitcoin?.usd_24h_change != null ? Number(d.bitcoin.usd_24h_change).toFixed(2) : '?') + '% 24h) · SOL $' + (d.solana?.usd ?? '?') + ' · TAO $' + (d.bittensor?.usd ?? '?'); }).catch(() => {});
$('loadSubnets').onclick = async () => {
  $('subnetStatus').textContent = 'Loading…';
  try {
    const d = await j('/api/subnets');
    const list = d.data?.subnets || d.data || [];
    window._subnets = Array.isArray(list) ? list : [];
    $('subnetStatus').textContent = window._subnets.length + ' subnets loaded from metagraph.sh — free, no key';
    drawSubnets('');
    // Offer loaded subnets as signal sources too, keeping the featured defaults first.
    const src = $('source');
    const seen = new Set([...src.options].map(o => o.value));
    window._subnets.slice(0, 30).forEach(s => {
      const label = `SN${s.netuid ?? s.id} ${s.name || s.title || ''}`.trim();
      if (s.netuid != null && !seen.has(label)) { const o = document.createElement('option'); o.value = label; o.textContent = label; src.appendChild(o); seen.add(label); }
    });
  } catch (e) { $('subnetStatus').textContent = 'Failed: ' + e.message; }
};
$('subnetFilter').oninput = e => drawSubnets(e.target.value.toLowerCase());
function drawSubnets(f) {
  const rows = (window._subnets || []).filter(s => !f || JSON.stringify(s).toLowerCase().includes(f)).slice(0, 30);
  $('subnetRows').innerHTML = rows.map(s => `<tr><td>${s.netuid ?? s.id ?? '?'}</td><td>${s.name || s.title || '—'}</td><td>${(s.tags || s.categories || []).join(', ') || ''}</td><td><button onclick="detail(${s.netuid ?? s.id})">Detail</button></td></tr>`).join('') || '<tr><td colspan="4">No matches.</td></tr>';
}
window.detail = async (id) => { try { const d = await j('/api/subnets/' + id); $('subnetDetail').innerHTML = '<pre>' + JSON.stringify(d, null, 2).slice(0, 3000) + '</pre>'; } catch (e) { $('subnetDetail').textContent = 'Failed: ' + e.message; } };
async function saveSignal(asset, direction, confidence, source, note) {
  const gt = await j('/api/ground-truth?ids=' + asset);
  const price = gt[asset]?.usd;
  const change24h = gt[asset]?.usd_24h_change;
  if (price == null) throw new Error('No live price for ' + asset);
  const sig = { asset, direction, confidence, price, source, time: new Date().toISOString(), horizon_hours: +$('horizon').value };
  log.push(sig); localStorage.setItem('tb-signals', JSON.stringify(log)); renderLog();
  $('p0').value = price; $('dir').value = direction; $('conf').value = confidence;
  $('signalOut').innerHTML = `<p><b>Signal saved:</b> ${asset.toUpperCase()} ${direction} @ $${price} (24h ${change24h != null ? Number(change24h).toFixed(2) : '?'}%), confidence ${confidence}, source ${source}, ${sig.time}. ${note || ''} Score it in Step 3 after the horizon.</p>`;
}
$('createBtn').onclick = async () => {
  $('signalOut').textContent = 'Saving signal…';
  try { await saveSignal($('asset').value, $('sigDir').value, +$('sigConf').value, $('source').value, ''); }
  catch (e) { $('signalOut').textContent = 'Failed: ' + e.message; }
};
$('momentumBtn').onclick = async () => {
  $('signalOut').textContent = 'Reading 24h momentum…';
  try {
    const asset = $('asset').value;
    const gt = await j('/api/ground-truth?ids=' + asset);
    const change = gt[asset]?.usd_24h_change;
    if (change == null) throw new Error('No 24h change for ' + asset);
    const direction = change > 0.5 ? 'up' : change < -0.5 ? 'down' : 'flat';
    await saveSignal(asset, direction, 0.6, $('source').value, `Rule: 24h momentum ${change.toFixed(2)}% → ${direction}. Transparent and repeatable, no AI.`);
  } catch (e) { $('signalOut').textContent = 'Failed: ' + e.message; }
};
$('scoreBtn').onclick = async () => {
  try {
    const out = await j('/api/validate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ signal: { direction: $('dir').value, confidence: +$('conf').value, price_at_signal: +$('p0').value }, realized_price: +$('p1').value }) });
    $('scoreOut').innerHTML = `<b>Score ${out.score}/100</b> — actual ${out.actual_direction}, realized ${out.realized_return_pct}% · direction ${out.components.direction} + calibration ${out.components.calibration} + magnitude ${out.components.magnitude}`;
    if (log.length) { log[log.length - 1].score = out.score; localStorage.setItem('tb-signals', JSON.stringify(log)); renderLog(); }
  } catch (e) { $('scoreOut').textContent = 'Failed: ' + e.message; }
};
$('clearLog').onclick = () => { localStorage.removeItem('tb-signals'); log.length = 0; renderLog(); };
