'use strict';

/* =========================================================
   Stats view
   ========================================================= */
function renderStats() {
  const history = state.history;
  const has = history.length > 0;
  const secs = history.reduce((a, h) => a + (h.secs || 0), 0);
  const learn = state.learn;
  const cards = [
    ['Lines and tests', history.length],
    ['Time typing', secs >= 3600 ? `${Math.floor(secs / 3600)}h ${Math.round(secs % 3600 / 60)}m` : `${Math.round(secs / 60)}m`],
    ['Average wpm', has ? fmt(avg(history.map(h => h.wpm))) : '–'],
    ['Last 10 average', has ? fmt(avg(history.slice(-10).map(h => h.wpm))) : '–'],
    ['Best wpm', has ? fmt(Math.max(...history.map(h => h.wpm))) : '–'],
    ['Average accuracy', has ? fmt(avg(history.map(h => h.acc))) + '%' : '–'],
    ['Keys unlocked', `${learn.phase === 'both' ? ORDER.length : learn.u}/${ORDER.length}`],
  ];
  $('statCards').innerHTML = cards.map(([k, v]) => `<div class="sc"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  const r = rolling(), nm = nextMilestone();
  $('mileNote').textContent = `A milestone counts once your average over the last ${MILE_WINDOW} lines or tests of real words with both hands reaches it, at ${MILE_ACC}% accuracy or better. One-hand lines and key drills don't count. ` +
    (r ? `Your average right now: ${fmt(r.wpm)} wpm at ${fmt(r.acc)}%.` : `You need ${MILE_MIN} qualifying lines or tests before it starts counting.`);
  $('milestones').innerHTML = MILESTONES.map(m => {
    const got = state.milestones[m];
    const cls = got ? 'got' : m === nm ? 'next' : 'far';
    return `<div class="ms ${cls}">${m}<small>${got ? new Date(got).toLocaleDateString() : m === nm ? 'next' : 'wpm'}</small></div>`;
  }).join('');
  const recent = history.slice(-100);
  drawChart($('chartWpm'), recent.map(h => h.wpm), {});
  drawChart($('chartAcc'), recent.map(h => h.acc), { max: 100 });
  const wk = weakKeys(8);
  $('weakKeys').innerHTML = wk.length
    ? wk.map(k => `<div class="wk"><div class="c">${k.c}</div><div class="d">${fmt((1 - k.err) * 100)}% hit, ${Math.round(k.ms || 0)} ms</div></div>`).join('')
    : '<p class="muted">Type a little first. A key needs 15 presses before it is ranked.</p>';
}
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function drawChart(cv, vals, opt) {
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  ctx.font = '12px Figtree, sans-serif';
  if (vals.length < 2) {
    ctx.fillStyle = cssVar('--dim');
    ctx.fillText('Finish two or more lines to see a trend.', 16, 28);
    return;
  }
  const pad = { l: 40, r: 14, t: 14, b: 14 };
  let lo = Math.floor((Math.min(...vals) - 3) / 5) * 5;
  let hi = Math.ceil((Math.max(...vals) + 3) / 5) * 5;
  if (opt.max) hi = Math.min(hi, opt.max);
  if (hi - lo < 10) lo = hi - 10;
  const X = i => pad.l + (i / (vals.length - 1)) * (w - pad.l - pad.r);
  const Y = v => pad.t + (1 - (v - lo) / (hi - lo)) * (h - pad.t - pad.b);
  ctx.strokeStyle = cssVar('--line'); ctx.fillStyle = cssVar('--dim'); ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const v = lo + (hi - lo) * i / 4;
    const y = Math.round(Y(v)) + 0.5;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
    ctx.fillText(Math.round(v), 8, y + 4);
  }
  vals.forEach((v, i) => { ctx.beginPath(); ctx.arc(X(i), Y(v), 2.5, 0, Math.PI * 2); ctx.fill(); });
  ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 2; ctx.beginPath();
  vals.forEach((v, i) => {
    const m = avg(vals.slice(Math.max(0, i - 9), i + 1));
    if (i) ctx.lineTo(X(i), Y(m)); else ctx.moveTo(X(i), Y(m));
  });
  ctx.stroke();
}

$('btnExport').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tenfold-progress-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('fileImport').addEventListener('change', e => {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const s = JSON.parse(r.result);
      if (!s || !Array.isArray(s.history)) throw new Error('shape');
      if (!confirm('Replace your current progress with the imported file?')) return;
      state = normalize(s);
      save(); refreshAll(); toast('Progress imported');
    } catch (err) { toast('That file is not a Tenfold progress export'); }
  };
  r.readAsText(f);
  e.target.value = '';
});
$('btnReset').addEventListener('click', () => {
  if (!confirm('Delete all history, key stats and course progress? This cannot be undone.')) return;
  state = freshState();
  state.onboarded = true; // a reset clears progress and settings but does not replay the welcome screen
  save(); refreshAll(); toast('Progress reset');
});
