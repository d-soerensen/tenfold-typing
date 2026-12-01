'use strict';

/* =========================================================
   Keyboard model: a layout (which character sits on which key) plus a
   physical shape (60%, 65%, Alice). Letters sit in the same place in every
   layout here, so practice words and letter stats stay the same; layouts
   differ in punctuation, the extra ISO key and the Enter shape.
   ========================================================= */
const LOCALES = {
  us: {
    name: 'English (US, ANSI)', iso: false,
    num: [['`', '~'], ['1', '!'], ['2', '@'], ['3', '#'], ['4', '$'], ['5', '%'], ['6', '^'], ['7', '&'], ['8', '*'], ['9', '('], ['0', ')'], ['-', '_'], ['=', '+']],
    top: [['[', '{'], [']', '}'], ['\\', '|']],
    home: [[';', ':'], ["'", '"']],
    bottom: [[',', '<'], ['.', '>'], ['/', '?']],
  },
  uk: {
    name: 'English (UK, ISO)', iso: true,
    num: [['`', '¬'], ['1', '!'], ['2', '"'], ['3', '£'], ['4', '$'], ['5', '%'], ['6', '^'], ['7', '&'], ['8', '*'], ['9', '('], ['0', ')'], ['-', '_'], ['=', '+']],
    top: [['[', '{'], [']', '}']],
    home: [[';', ':'], ["'", '@'], ['#', '~']],
    extra: ['\\', '|'],
    bottom: [[',', '<'], ['.', '>'], ['/', '?']],
  },
  dk: {
    name: 'Danish (ISO)', iso: true,
    num: [['½', '§'], ['1', '!'], ['2', '"'], ['3', '#'], ['4', '¤'], ['5', '%'], ['6', '&'], ['7', '/'], ['8', '('], ['9', ')'], ['0', '='], ['+', '?'], ['´', '`']],
    top: [['å', 'Å'], ['¨', '^']],
    home: [['æ', 'Æ'], ['ø', 'Ø'], ["'", '*']],
    extra: ['<', '>'],
    bottom: [[',', ';'], ['.', ':'], ['-', '_']],
  },
};
const BOARDS = { std60: 'Standard 60%', std65: 'Standard 65% (arrows)', alice: 'Alice 65% (split)' };
const FINGER_NAME = {
  lp: 'left pinky', lr: 'left ring finger', lm: 'left middle finger', li: 'left index finger',
  ri: 'right index finger', rm: 'right middle finger', rr: 'right ring finger', rp: 'right pinky', th: 'thumb',
};
// fingers by position along each row of character keys
const ROW_FINGERS = {
  num:    ['lp', 'lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp'],
  top:    ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp', 'rp'],
  home:   ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp'],
  bottom: ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp'],
};
let FINGER_OF = {}, CHAR_KEY = {}, KEY_POS = {}, HOME_OF = {};

const charKey = (pair, finger) => ({ id: pair[0], label: pair[0], shift: pair[1], finger });
const modKey = (id, label, w, finger = 'th') => ({ id, label, w, finger, mod: true });
const gap = w => ({ spacer: true, w });
/* The four character rows plus modifiers, for a given layout */
function keyRows(layout, alice) {
  const fingers = (name, keys) => keys.map((pair, i) => charKey(pair, ROW_FINGERS[name][i] || 'rp'));
  const num = fingers('num', layout.num);
  if (alice) num[6].finger = 'li'; // on an Alice board 6 sits on the left half
  const top = fingers('top', [...'qwertyuiop'].map(c => [c, c.toUpperCase()]).concat(layout.top));
  const home = fingers('home', [...'asdfghjkl'].map(c => [c, c.toUpperCase()]).concat(layout.home));
  const bottom = fingers('bottom', [...'zxcvbnm'].map(c => [c, c.toUpperCase()]).concat(layout.bottom));
  const extra = layout.iso ? [charKey(layout.extra, 'lp')] : [];
  return { num, top, home, bottom, extra };
}
/* Returns halves -> rows -> keys */
function buildModel(locale, board) {
  const layout = LOCALES[locale] || LOCALES.us;
  const alice = board === 'alice';
  const k = keyRows(layout, alice);
  const iso = layout.iso;
  const wide = board === 'std65';
  let halves;
  if (!alice) {
    const topEnd = iso ? [modKey('Enter', 'Enter', 1.5, 'rp')] : [];
    if (!iso) k.top[k.top.length - 1].w = 1.5; // ANSI backslash key
    const rows = [
      [...k.num, modKey('Backspace', 'Backspace', 2, 'rp'), ...(wide ? [modKey('Del', 'Del', 1)] : [])],
      [modKey('Tab', 'Tab', 1.5, 'lp'), ...k.top, ...topEnd, ...(wide ? [modKey('PgUp', 'PgUp', 1)] : [])],
      [modKey('Caps', 'Caps', 1.75, 'lp'), ...k.home, iso ? modKey('Enter2', '', 1.25, 'rp') : modKey('Enter', 'Enter', 2.25, 'rp'), ...(wide ? [modKey('PgDn', 'PgDn', 1)] : [])],
      [modKey('ShiftL', 'Shift', iso ? 1.25 : 2.25, 'lp'), ...k.extra, ...k.bottom, modKey('ShiftR', 'Shift', wide ? 1.75 : 2.75, 'rp'), ...(wide ? [modKey('Up', '↑', 1), modKey('End', 'End', 1)] : [])],
      wide
        ? [modKey('CtrlL', 'Ctrl', 1.25), modKey('Meta', '', 1.25), modKey('AltL', 'Alt', 1.25), modKey('Space', '', 6.25), modKey('AltR', 'Alt', 1), modKey('Fn', 'Fn', 1), modKey('CtrlR', 'Ctrl', 1), modKey('Left', '←', 1), modKey('Down', '↓', 1), modKey('Right', '→', 1)]
        : [modKey('CtrlL', 'Ctrl', 1.25), modKey('Meta', '', 1.25), modKey('AltL', 'Alt', 1.25), modKey('Space', '', 6.25), modKey('AltR', 'Alt', 1.25), modKey('Fn', '', 1.25), modKey('Menu', '', 1.25), modKey('CtrlR', 'Ctrl', 1.25)],
    ];
    halves = [rows];
  } else {
    // split between 6|7, T|Y, G|H, B|N; right-half rows are shifted to keep the stagger
    const shiftL = iso ? 1.25 : 2.25;
    const left = [
      k.num.slice(0, 7),
      [modKey('Tab', 'Tab', 1.5, 'lp'), ...k.top.slice(0, 5)],
      [modKey('Caps', 'Caps', 1.75, 'lp'), ...k.home.slice(0, 5)],
      [modKey('ShiftL', 'Shift', shiftL, 'lp'), ...k.extra, ...k.bottom.slice(0, 5)],
      [modKey('CtrlL', 'Ctrl', 1.25), modKey('AltL', 'Alt', 1.25), modKey('Space', '', 2.75)],
    ];
    if (!iso) k.top[k.top.length - 1].w = 1.5;
    // Alice boards have a second B on the right half, just left of N
    const b2 = { id: 'b2', label: 'b', finger: 'ri', dup: true };
    const starts = [7, 6.5, 6.75, shiftL + (iso ? 1 : 0) + 4]; // where right-half rows begin on a staggered board
    const min = Math.min(...starts);
    const right = [
      [gap(starts[0] - min), ...k.num.slice(7), modKey('Backspace', 'Backspace', 2, 'rp')],
      [gap(starts[1] - min), ...k.top.slice(5), ...(iso ? [modKey('Enter', 'Enter', 1.5, 'rp')] : [])],
      [gap(starts[2] - min), ...k.home.slice(5), iso ? modKey('Enter2', '', 1.25, 'rp') : modKey('Enter', 'Enter', 2.25, 'rp')],
      [gap(starts[3] - min), b2, ...k.bottom.slice(5), modKey('ShiftR', 'Shift', 2.75, 'rp')],
      [gap(0.5), modKey('SpaceR', '', 2.25), modKey('AltR', 'Alt', 1.25), modKey('CtrlR', 'Ctrl', 1.25)],
    ];
    halves = [left, right];
  }
  // derived lookups
  FINGER_OF = {}; CHAR_KEY = { ' ': { key: 'Space', shift: false } }; KEY_POS = {};
  halves.flat(2).forEach(key => {
    if (key.spacer) return;
    FINGER_OF[key.id] = key.finger;
    if (key.mod || key.dup) return; // the second B types the same letter as the first
    CHAR_KEY[key.id] = { key: key.id, shift: false };
    if (key.shift && !CHAR_KEY[key.shift]) CHAR_KEY[key.shift] = { key: key.id, shift: true };
  });
  // positions on a plain staggered board, used for "up and to the left of F" style tips
  const plain = keyRows(layout, false);
  [[1.5, plain.top], [1.75, plain.home], [(iso ? 1.25 : 2.25), [...plain.extra, ...plain.bottom]], [0, plain.num]].forEach(([x0, row], idx) => {
    const r = [1, 2, 3, 0][idx];
    row.forEach((key, i) => { KEY_POS[key.id] = { r, x: x0 + i + 0.5 }; });
  });
  HOME_OF = { lp: 'a', lr: 's', lm: 'd', li: 'f', ri: 'j', rm: 'k', rr: 'l', rp: layout.home[0][0] };
  return halves;
}

let keyEls = {};
function buildKeyboard() {
  const halves = buildModel(state.settings.locale, state.settings.board);
  const kb = $('keyboard');
  kb.innerHTML = '';
  kb.classList.toggle('split', halves.length > 1);
  keyEls = {};
  halves.forEach((rows, hi) => {
    const half = document.createElement('div');
    half.className = 'kb-half' + (halves.length > 1 ? (hi ? ' r' : ' l') : '');
    rows.forEach(row => {
      const r = document.createElement('div');
      r.className = 'kb-row';
      row.forEach(k => {
        const el = document.createElement('div');
        if (k.spacer) {
          if (k.w > 0) { el.className = 'key spacer'; el.style.setProperty('--w', k.w); r.appendChild(el); }
          return;
        }
        el.className = 'key' + (k.mod ? ' mod' : '') + (k.id === 'f' || k.id === 'j' ? ' bump' : '');
        el.style.setProperty('--w', k.w || 1);
        el.style.setProperty('--fc', `var(--f-${k.finger || 'th'})`);
        el.innerHTML = `<span>${escapeHtml(k.label)}</span><span class="pct"></span>`;
        keyEls[k.id] = el;
        r.appendChild(el);
      });
      half.appendChild(r);
    });
    kb.appendChild(half);
  });
}

let nextKeyEls = [];
function showNextKey(ch) {
  nextKeyEls.forEach(el => el.classList.remove('next'));
  nextKeyEls = [];
  const hint = $('fingerHint');
  const info = ch == null ? null : CHAR_KEY[ch];
  if (!info) { hint.textContent = ''; return; }
  const f = FINGER_OF[info.key];
  nextKeyEls = [keyEls[info.key]];
  if (ch === ' ' && keyEls.SpaceR) nextKeyEls.push(keyEls.SpaceR); // split board: either spacebar
  const twinB = info.key === 'b' && keyEls.b2;                      // Alice: B on both halves
  if (twinB) nextKeyEls.push(keyEls.b2);
  let txt = `<b>${ch === ' ' ? 'Space' : escapeHtml(ch)}</b> with your ${FINGER_NAME[f]}`;
  if (twinB) txt += ', or your right index finger on the right-half B';
  if (info.shift) {
    const shiftId = f[0] === 'l' ? 'ShiftR' : 'ShiftL';
    nextKeyEls.push(keyEls[shiftId]);
    txt += `, holding ${shiftId === 'ShiftR' ? 'right' : 'left'} Shift`;
  }
  hint.innerHTML = txt;
  nextKeyEls.forEach(el => el && el.classList.add('next'));
}
function flashKey(ch, ok) {
  const info = CHAR_KEY[ch];
  if (!info) return;
  const cls = ok ? 'hit-ok' : 'hit-no';
  [keyEls[info.key], keyEls[info.key + '2'], info.key === 'Space' ? keyEls.SpaceR : null].forEach(el => {
    if (!el) return;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 130);
  });
}
function paintHeat() {
  $('keyboard').classList.toggle('heat', state.settings.heat);
  Object.entries(keyEls).forEach(([id, el]) => {
    const st = state.keys[id === 'b2' ? 'b' : id];
    const pct = el.querySelector('.pct');
    if (!state.settings.heat || !st || st.h < 5) { el.style.removeProperty('--heat'); if (pct) pct.textContent = ''; return; }
    const acc = 1 - st.m / st.h;
    const t = Math.max(0, Math.min(1, (acc - 0.85) / 0.15));
    el.style.setProperty('--heat', `hsl(${Math.round(t * 140)} 40% ${30 + t * 8}%)`);
    if (pct) pct.textContent = Math.round(acc * 100);
  });
}
