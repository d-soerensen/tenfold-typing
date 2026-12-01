'use strict';

/* =========================================================
   Tips: short coaching based on what your typing shows
   ========================================================= */
// KEY_POS and HOME_OF come from buildModel(), so they follow the chosen layout
function direction(from, to) {
  const a = KEY_POS[from], b = KEY_POS[to];
  if (!a || !b) return '';
  const v = b.r < a.r ? 'up' : b.r > a.r ? 'down' : '';
  const dx = b.x - a.x;
  const h = Math.abs(dx) >= 0.45 ? (dx > 0 ? 'right' : 'left') : '';
  if (v && h) return `${v} and to the ${h} of`;
  if (v) return `straight ${v} from`;
  if (h) return `to the ${h} of`;
  return 'on';
}
function reachText(k) {
  const f = FINGER_OF[k], home = HOME_OF[f];
  if (!home || home === k) return `your ${FINGER_NAME[f]}, on its home key`;
  return `your ${FINGER_NAME[f]}, ${direction(home, k)} ${home.toUpperCase()}`;
}
function showTip(id, text) {
  session.tipLine = session.lines;
  session.tipId = id;
  session.tipSeen[id] = session.lines;
  $('tip').textContent = text;
  $('tip').hidden = false;
}
function tipForUnlock(before) {
  const learn = state.learn;
  const up = id => id.toUpperCase();
  const inner = LETTERS.rightHome[0]; // the letter the right index finger reaches inward for (H on QWERTY)
  if (before.phase === 'left' && learn.phase === 'right') {
    showTip('phase-right', `Right hand now. Rest on ${['ri', 'rm', 'rr', 'rp'].map(f => up(HOME_OF[f])).join(' ')} with your index finger on the bump under ${up(HOME_OF.ri)}.` +
      (inner && inner !== HOME_OF.ri && FINGER_OF[inner] === 'ri' ? ` ${up(inner)} is your right index finger too: reach to the left of ${up(HOME_OF.ri)} and come straight back.` : ''));
  } else if (learn.phase === 'both' && before.phase !== 'both') {
    showTip('phase-both', `Both hands from here. Keep both index fingers on the ${up(HOME_OF.li)} and ${up(HOME_OF.ri)} bumps and let each hand do its own side; the on-screen keyboard colours show which finger owns each key.`);
  } else if (learn.newest && learn.u !== before.u) {
    const k = learn.newest;
    showTip('new-' + k, `New key ${k.toUpperCase()}: ${reachText(k)}. Return to the home key after every press, even when the next letter is ${k.toUpperCase()} again.`);
  }
}
function maybeTip() {
  if (session.tipId && session.lines - session.tipLine >= 5) { $('tip').hidden = true; session.tipId = null; }
  if (session.lines - session.tipLine < 3) return;
  const seen = session.tipSeen;
  const fresh = id => seen[id] == null || session.lines - seen[id] >= 15;
  const learnLines = state.history.filter(h => h.src === 'learn');
  const last3 = learnLines.slice(-3), last5 = learnLines.slice(-5);

  // 1. the same mix-up keeps happening (most specific, so it goes first)
  const pairs = Object.entries(session.confuse).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
  for (const [pair, n] of pairs) {
    const [want, got] = pair.split('>');
    if (!fresh('mix-' + pair)) continue;
    let text;
    if (want === ' ') text = `${n} times you went into the next letter instead of pressing Space. Finish each word with a deliberate tap of your thumb.`;
    else if (got === ' ') text = `${n} times you pressed Space before the word was finished. Read the whole word before you start it.`;
    else if (!/^[a-z]$/.test(want) || !/^[a-z]$/.test(got)) continue;
    else if (/^[lr]i$/.test(FINGER_OF[got]) && !/^[lr]i$/.test(FINGER_OF[want])) text = `Your index finger keeps reaching for ${want.toUpperCase()} (${n} times you hit ${got.toUpperCase()}). That's the old hunt-and-peck habit. Park the index finger on its bump, press ${want.toUpperCase()} with ${reachText(want)}, and go slower than feels natural. The next lines drill ${want.toUpperCase()} and ${got.toUpperCase()} side by side.`;
    else if (FINGER_OF[want] === FINGER_OF[got]) text = `You often press ${got.toUpperCase()} when you mean ${want.toUpperCase()}. Both belong to your ${FINGER_NAME[FINGER_OF[want]]}; ${want.toUpperCase()} is ${direction(got, want)} ${got.toUpperCase()}.`;
    else text = `You often press ${got.toUpperCase()} when you mean ${want.toUpperCase()}. ${want.toUpperCase()} belongs to ${reachText(want)}, not your ${FINGER_NAME[FINGER_OF[got]]}.`;
    session.confuse[pair] = 0;
    showTip('mix-' + pair, text);
    return;
  }
  // 2. accuracy slipping
  if (last3.length === 3 && avg(last3.map(h => h.acc)) < 90 && fresh('acc')) {
    showTip('acc', `Your accuracy slipped to ${Math.round(avg(last3.map(h => h.acc)))}% over the last three lines. Ease off a little: keys unlock on clean presses, not fast ones.`);
    return;
  }
  // 3. a long pause before one key usually means a look at the keyboard
  const active = activeKeys().filter(c => state.keys[c] && state.keys[c].ms && state.keys[c].n >= 10);
  if (active.length >= 3) {
    const mean = avg(active.map(c => state.keys[c].ms));
    const slow = active.slice().sort((x, y) => state.keys[y].ms - state.keys[x].ms)[0];
    const ms = state.keys[slow].ms;
    if (ms > mean * 1.8 && ms > 350 && fresh('slow-' + slow)) {
      showTip('slow-' + slow, `You pause before ${slow.toUpperCase()} (about ${Math.round(ms)} ms, other keys ${Math.round(mean)} ms). That pause is usually a glance at the keyboard. Keep your eyes on the text and let ${reachText(slow)} find it.`);
      return;
    }
  }
  // 4. clean but slow: time to push
  if (last5.length === 5 && last5.every(h => h.acc >= 98) && avg(last5.map(h => h.wpm)) < state.learn.target && fresh('push')) {
    showTip('push', `Five clean lines in a row. You can afford to push the speed now; keys unlock once they reach ${state.learn.target} wpm.`);
  }
}
