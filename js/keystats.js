'use strict';

/* =========================================================
   Key statistics and mastery
   h/m: lifetime presses and first-try misses
   a:   recent first-try accuracy (moving average, used before r fills up)
   r:   the last 30 presses, "1" = right first try, "0" = missed
   ms:  recent time to reach the key (moving average)
   n:   presses counted toward mastery
   ========================================================= */
let lastKeyT = 0;
function keyStat(id) {
  const st = state.keys[id] || (state.keys[id] = { h: 0, m: 0, ms: 0, a: 1, n: 0, r: '' });
  if (st.a == null) { st.a = st.h ? 1 - st.m / st.h : 1; st.n = Math.min(st.h, MIN_SAMPLES); }
  return st;
}
function recordKey(expected, ok) {
  if (expected == null) return;
  const c = expected.toLowerCase();
  const st = keyStat(CHAR_KEY[c] ? CHAR_KEY[c].key : c);
  st.h++;
  st.n++;
  if (!ok) st.m++;
  st.a = st.a * 0.92 + (ok ? 0.08 : 0);
  st.r = ((st.r || '') + (ok ? '1' : '0')).slice(-RECENT);
  const now = performance.now();
  const dt = now - lastKeyT;
  lastKeyT = now;
  if (ok && dt > 20 && dt < 2000) st.ms = st.ms ? st.ms * 0.9 + dt * 0.1 : dt;
}
/* Letter pairs and mix-ups. A pair is the character before plus the one
   wanted, so "sa" is the move from S to A and "a " is A then Space. */
function recordMistakeData(pos, w, exp, ok, got) {
  const prev = pos > 0 ? w[pos - 1] : ' ';
  const bg = (prev + exp).toLowerCase();
  if (/^[a-z ][a-z ]$/.test(bg) && bg !== '  ') {
    const b = state.mistakes.bi[bg] || (state.mistakes.bi[bg] = { n: 0, e: 0 });
    b.n++;
    b.e = b.e * 0.88 + (ok ? 0 : 0.12);
  }
  if (!ok && got && /^[a-z ]$/i.test(exp) && /^[a-z ]$/i.test(got)) {
    const p = exp.toLowerCase() + '>' + got.toLowerCase();
    state.mistakes.conf[p] = (state.mistakes.conf[p] || 0) + 1;
  }
}
function fadeMistakes() {
  const c = state.mistakes.conf;
  Object.keys(c).forEach(p => { c[p] *= 0.95; if (c[p] < 0.5) delete c[p]; });
}
const inSet = (s, set) => [...s].every(ch => ch === ' ' || set.includes(ch));
function weakBigrams(set, n = 3) {
  return Object.entries(state.mistakes.bi)
    .filter(([bg, b]) => b.n >= 4 && b.e >= 0.06 && inSet(bg, set))
    .sort((x, y) => y[1].e - x[1].e).slice(0, n).map(([bg]) => bg);
}
function topConfusions(set, n = 2) {
  return Object.entries(state.mistakes.conf)
    .filter(([p, v]) => v >= 2 && p[0] !== ' ' && p[2] !== ' ' && set.includes(p[0]) && set.includes(p[2]))
    .sort((x, y) => y[1] - x[1]).slice(0, n).map(([p]) => [p[0], p[2]]);
}

const targetMs = () => 12000 / state.learn.target; // ms per key at the target wpm
const keySpeed = c => (state.keys[c] && state.keys[c].ms ? 12000 / state.keys[c].ms : 0);
/* Accuracy over the last 30 presses (falls back to the moving average
   for keys saved before the 30-press record existed) */
function recentAcc(st) {
  if (st.r && st.r.length >= 10) return st.r.split('').filter(x => x === '1').length / st.r.length;
  return st.a != null ? st.a : 1 - st.m / Math.max(1, st.h);
}
const recentHits = st => (st.r ? st.r.split('').filter(x => x === '1').length : 0);
/* 0..1, where 1 means the key is learned: at least 50 presses, a full
   record of the last 30 with 95% or better (at most one miss), and the
   target speed. The bar shows whichever of the three is furthest behind. */
function keyProgress(c) {
  const st = state.keys[c];
  if (!st || !st.ms) return 0;
  const n = st.n != null ? st.n : st.h;
  const acc = Math.min(1, recentAcc(st) / MASTER_ACC);
  const spd = Math.min(1, targetMs() / st.ms);
  const p = Math.min(acc, spd, n / MIN_SAMPLES);
  // never "learned" until the full 30-press record exists
  return (st.r || '').length < RECENT ? Math.min(p, 0.99) : p;
}
function keyDetail(c) {
  const st = state.keys[c];
  if (!st || !st.ms) return 'Not typed yet';
  const n = st.n != null ? st.n : st.h;
  const r = st.r || '';
  const last = r.length ? `last ${r.length}: ${recentHits(st)} right (${Math.round(recentAcc(st) * 100)}%)` : `${Math.round(recentAcc(st) * 100)}% accuracy`;
  return `${Math.min(n, MIN_SAMPLES)}/${MIN_SAMPLES} presses, ${last}, ${Math.round(keySpeed(c))} of ${state.learn.target} wpm`;
}
/* A key counts as learned once it has reached target at least once.
   It can still come back as a focus key if it slips later. */
const atTarget = c => !!state.learn.done[c];
function weakKeys(n) {
  const list = Object.entries(state.keys).filter(([c, s]) => s.h >= 15 && /^[a-z]$/.test(c));
  if (!list.length) return [];
  const avgMs = list.reduce((a, [, s]) => a + (s.ms || 0), 0) / list.length || 1;
  return list.map(([c, s]) => {
    const err = s.m / s.h;
    const slow = (s.ms || avgMs) / avgMs;
    return { c, err, ms: s.ms, score: err * 12 + slow };
  }).sort((a, b) => b.score - a.score).slice(0, n);
}
function weakPool() {
  const weak = weakKeys(5).map(k => k.c).join('');
  if (weak.length < 2) return TOP200;
  return ALL_WORDS.filter(w => hits(w, weak) > 0).flatMap(w => Array(Math.min(3, hits(w, weak))).fill(w));
}
