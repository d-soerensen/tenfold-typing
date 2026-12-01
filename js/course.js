'use strict';

/* =========================================================
   Course: keys unlock one at a time, in an order that follows the keyboard
   layout (LEFT_ORDER, RIGHT_ORDER and ORDER are set in keyboard.js)
   ========================================================= */
const LEFT_START = 5;   // keys unlocked at the start of the left hand: F D S A G on QWERTY
const RIGHT_START = 4;  // and of the right hand: J K L H on QWERTY
const PHASES = { left: 'Left hand', right: 'Right hand', both: 'Both hands' };
const MASTER_ACC = 28 / 30; // a learned key has at most two misses in its last 30 presses
const MIN_SAMPLES = 50; // presses of a key before it can count as learned
const RECENT = 30;      // accuracy is judged over this many most recent presses
const LINE_ITEMS = 10;

/* =========================================================
   Course state
   ========================================================= */
function activeKeys() {
  const learn = state.learn;
  if (learn.phase === 'left') return ORDER.slice(0, learn.u);
  if (learn.phase === 'right') return ORDER.slice(LEFT_ORDER.length, learn.u);
  return ORDER.slice();
}
/* Weakness ranks keys by recent errors and hesitation, with no cap at the
   target, so a key at 96% still counts as weaker than one at 100%. */
function weaknessMap(active) {
  const times = active.map(k => state.keys[k] && state.keys[k].ms).filter(Boolean);
  const mean = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 1;
  const m = {};
  active.forEach(c => {
    const st = state.keys[c];
    if (!st || !st.ms || (st.n != null && st.n < 5)) { m[c] = 1.5; return; } // barely typed: treat as weak
    m[c] = (1 - recentAcc(st)) * 10 + st.ms / mean;
  });
  return m;
}
function focusKey(active) {
  const learn = state.learn;
  if (learn.newest && active.includes(learn.newest) && !atTarget(learn.newest)) return learn.newest;
  return weakestIn(active, 1)[0];
}
function weakestIn(active, n) {
  const m = weaknessMap(active);
  return active.slice().sort((x, y) => m[y] - m[x]).slice(0, n);
}
const newKeyMsg = k => `New key: ${k.toUpperCase()}. Type it with your ${FINGER_NAME[FINGER_OF[k]]}.`;
function unlockNext() {
  const learn = state.learn;
  if (learn.phase === 'left') {
    if (learn.u < LEFT_ORDER.length) { const k = ORDER[learn.u++]; learn.newest = k; return newKeyMsg(k); }
    learn.phase = 'right'; learn.u = LEFT_ORDER.length + RIGHT_START; learn.newest = null;
    return `Left hand done. The right hand starts now with ${spell(RIGHT_ORDER.slice(0, RIGHT_START))}.`;
  }
  if (learn.phase === 'right') {
    if (learn.u < ORDER.length) { const k = ORDER[learn.u++]; learn.newest = k; return newKeyMsg(k); }
    learn.phase = 'both'; learn.newest = null;
    return 'Right hand done. From now on you type real words with both hands.';
  }
  if (!learn.punct) { learn.punct = true; return 'Every key is at target. Capitals and punctuation now show up in your lines.'; }
  return null;
}
/* Layouts can have a different number of letters per hand, so after a layout
   change keep the unlock counter inside the current phase. */
function fitCourseToLayout() {
  const learn = state.learn;
  const clamp = (lo, hi) => Math.min(Math.max(learn.u, lo), hi);
  if (learn.phase === 'left') learn.u = clamp(LEFT_START, LEFT_ORDER.length);
  else if (learn.phase === 'right') learn.u = clamp(LEFT_ORDER.length + RIGHT_START, ORDER.length);
  if (learn.newest && !activeKeys().includes(learn.newest)) learn.newest = null;
  resetPools();
}
function checkUnlock() {
  const active = activeKeys();
  active.forEach(c => { if (keyProgress(c) >= 1 && !state.learn.done[c]) state.learn.done[c] = true; });
  if (!active.every(atTarget)) return false;
  const msg = unlockNext();
  if (msg) toast(msg, 5000);
  return !!msg;
}

/* =========================================================
   Daily session: four blocks spread over the daily goal
   ========================================================= */
const BLOCKS = [
  { id: 'warmup', name: 'Warm-up', share: 0.13, how: 'easy lines on keys you already know' },
  { id: 'focus', name: 'Focus', share: 0.40, how: 'your newest and weakest keys' },
  { id: 'speed', name: 'Speed', share: 0.27, how: 'stay ahead of the yellow pace marker' },
  { id: 'real', name: 'Real text', share: 0.20, how: 'whole words at a steady rhythm' },
];
const EXTRA_BLOCK = { id: 'extra', name: 'Extra practice', share: 0, how: 'goal done, so this is a bonus on your weakest keys' };
const pad2 = n => String(n).padStart(2, '0');
const localDate = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const goalMs = () => state.learn.goalMin * 60000;
const todayMs = () => (state.daily.date === localDate() ? state.daily.ms : 0);
function currentBlock(extra = 0) {
  const f = (todayMs() + extra) / goalMs();
  let edge = 0;
  for (const b of BLOCKS) { edge += b.share; if (f < edge) return b; }
  return EXTRA_BLOCK;
}
function addDaily(ms) {
  const today = localDate();
  if (state.daily.date !== today) state.daily = { date: today, ms: 0, goalDone: false };
  state.daily.ms += ms;
  if (!state.daily.goalDone && state.daily.ms >= goalMs()) {
    state.daily.goalDone = true;
    const yesterday = localDate(Date.now() - 86400000);
    state.streak.count = state.streak.last === yesterday ? state.streak.count + 1 : state.streak.last === today ? state.streak.count : 1;
    state.streak.last = today;
    toast(`Daily goal done. Streak: ${state.streak.count} ${state.streak.count === 1 ? 'day' : 'days'}. Keep going if you like; it all counts.`, 6000);
  }
}
const streakNow = () => (state.streak.last === localDate() || state.streak.last === localDate(Date.now() - 86400000) ? state.streak.count : 0);

/* =========================================================
   Speed milestones: rolling average of real typing with both hands
   ========================================================= */
const MILESTONES = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 175, 190, 200];
const MILE_WINDOW = 20, MILE_MIN = 10, MILE_ACC = 92;
const qualifies = h => (h.src === 'learn' && h.pool === 'both') || ((h.src === 'practice' || h.src === 'baseline') && !/^k[A-Z]|^left|^right|^home$|^top$|^bottom$/.test(h.pool || ''));
function rolling() {
  const q = state.history.filter(qualifies).slice(-MILE_WINDOW);
  if (q.length < MILE_MIN) return null;
  return { wpm: avg(q.map(h => h.wpm)), acc: avg(q.map(h => h.acc)), n: q.length };
}
function checkMilestones() {
  const r = rolling();
  if (!r || r.acc < MILE_ACC) return;
  const fresh = MILESTONES.filter(m => r.wpm >= m && !state.milestones[m]);
  fresh.forEach(m => { state.milestones[m] = Date.now(); });
  if (fresh.length) toast(`Milestone: your average is now over ${fresh[fresh.length - 1]} wpm`, 6000);
}
const nextMilestone = () => MILESTONES.find(m => !state.milestones[m]);
