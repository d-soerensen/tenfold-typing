'use strict';

/* =========================================================
   Persistence
   ========================================================= */
const STORE_KEY = 'tenfold.v1';
const freshLearn = (target = 25, goalMin = 15) => ({ phase: 'left', u: LEFT_START, target, goalMin, punct: false, newest: null, done: {} });
const freshState = () => ({
  history: [],
  keys: {},
  baseline: null,
  daily: { date: null, ms: 0, goalDone: false },
  streak: { count: 0, last: null },
  milestones: {},
  // bi:   letter pairs ("sa", "a " = a then Space): n tries, e recent error rate
  // conf: mix-ups ("a>s" = wanted active, pressed state), fading counts
  mistakes: { bi: {}, conf: {} },
  learn: freshLearn(),
  settings: { mode: 'learn', pool: 'top200', len: 't30', punct: false, kb: true, heat: false, locale: 'us', board: 'std60' },
});
function normalize(s) {
  const f = freshState();
  const out = { ...f, ...s, settings: { ...f.settings, ...(s.settings || {}) }, learn: { ...f.learn, ...(s.learn || {}) } };
  if (!['learn', 'practice', 'baseline'].includes(out.settings.mode)) out.settings.mode = 'learn';
  delete out.progress; // tier progress from earlier versions
  return out;
}
let state = load();
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (e) { /* storage blocked or corrupt: start fresh */ }
  return freshState();
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}
