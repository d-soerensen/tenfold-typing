'use strict';

/* =========================================================
   Keyboard model: a layout (which character sits on which key) plus a
   physical shape (60%, 65%, Alice).

   A layout lists its four rows of character keys from left to right, with
   keys separated by spaces. One character is a letter key (Shift gives the
   capital); two characters are the plain and the shifted symbol. ISO
   layouts also have an "extra" key between left Shift and the bottom row.
   ========================================================= */
const LAYOUTS = {
  us: {
    name: 'English (US, ANSI)',
    num: '`~ 1! 2@ 3# 4$ 5% 6^ 7& 8* 9( 0) -_ =+',
    top: 'q w e r t y u i o p [{ ]} \\|',
    home: 'a s d f g h j k l ;: \'"',
    bottom: 'z x c v b n m ,< .> /?',
  },
  uk: {
    name: 'English (UK, ISO)',
    num: '`¬ 1! 2" 3£ 4$ 5% 6^ 7& 8* 9( 0) -_ =+',
    top: 'q w e r t y u i o p [{ ]}',
    home: 'a s d f g h j k l ;: \'@ #~',
    extra: '\\|',
    bottom: 'z x c v b n m ,< .> /?',
  },
  dk: {
    name: 'Danish (ISO)',
    num: '½§ 1! 2" 3# 4¤ 5% 6& 7/ 8( 9) 0= +? ´`',
    top: 'q w e r t y u i o p å ¨^',
    home: 'a s d f g h j k l æ ø \'*',
    extra: '<>',
    bottom: 'z x c v b n m ,; .: -_',
  },
  no: {
    name: 'Norwegian (ISO)',
    num: '|§ 1! 2" 3# 4¤ 5% 6& 7/ 8( 9) 0= +? \\`',
    top: 'q w e r t y u i o p å ¨^',
    home: 'a s d f g h j k l ø æ \'*',
    extra: '<>',
    bottom: 'z x c v b n m ,; .: -_',
  },
  se: {
    name: 'Swedish / Finnish (ISO)',
    num: '§½ 1! 2" 3# 4¤ 5% 6& 7/ 8( 9) 0= +? ´`',
    top: 'q w e r t y u i o p å ¨^',
    home: 'a s d f g h j k l ö ä \'*',
    extra: '<>',
    bottom: 'z x c v b n m ,; .: -_',
  },
  de: {
    name: 'German (QWERTZ, ISO)',
    num: '^° 1! 2" 3§ 4$ 5% 6& 7/ 8( 9) 0= ß? ´`',
    top: 'q w e r t z u i o p ü +*',
    home: 'a s d f g h j k l ö ä #\'',
    extra: '<>',
    bottom: 'y x c v b n m ,; .: -_',
  },
  fr: {
    name: 'French (AZERTY, ISO)',
    num: '² &1 é2 "3 \'4 (5 -6 è7 _8 ç9 à0 )° =+',
    top: 'a z e r t y u i o p ^¨ $£',
    home: 'q s d f g h j k l m ù% *µ',
    extra: '<>',
    bottom: 'w x c v b n ,? ;. :/ !§',
  },
  es: {
    name: 'Spanish (ISO)',
    num: 'ºª 1! 2" 3· 4$ 5% 6& 7/ 8( 9) 0= \'? ¡¿',
    top: 'q w e r t y u i o p `^ +*',
    home: 'a s d f g h j k l ñ ´¨ ç',
    extra: '<>',
    bottom: 'z x c v b n m ,; .: -_',
  },
  dvorak: {
    name: 'Dvorak (US, ANSI)',
    num: '`~ 1! 2@ 3# 4$ 5% 6^ 7& 8* 9( 0) [{ ]}',
    top: '\'" ,< .> p y f g c r l /? =+ \\|',
    home: 'a o e u i d h t n s -_',
    bottom: ';: q j k x b m w v z',
  },
  colemak: {
    name: 'Colemak (US, ANSI)',
    num: '`~ 1! 2@ 3# 4$ 5% 6^ 7& 8* 9( 0) -_ =+',
    top: 'q w f p g j l u y ;: [{ ]} \\|',
    home: 'a r s t d h n e i o \'"',
    bottom: 'z x c v b k m ,< .> /?',
  },
};
const parseRow = row => row.split(' ').map(key => [key[0], key.length > 1 ? key[1] : key.toUpperCase()]);
const BOARDS = {
  full: 'Full size (100%, numpad)', tkl: 'Tenkeyless (80%)', c75: '75% (function row, laptop-like)',
  std65: 'Standard 65% (arrows)', std60: 'Standard 60%', alice: 'Alice 65% (split)',
};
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
let TWIN = null; // on an Alice board, the key that sits on both halves

/* Where the letters a-z sit in the current layout. Everything that depends
   on key positions (unlock order, row and hand drills) is derived from it. */
let LETTERS = {}, LEFT_ORDER = [], RIGHT_ORDER = [], ORDER = [], KB_LETTERS = [];
// unlock order by position: "h3" is the home row, fourth key from the left
const LEFT_UNLOCK = 'h3 h2 h1 h0 h4 t3 t2 t1 t4 t0 b3 b2 b4 b1 b0'.split(' ');
const RIGHT_UNLOCK = 'h6 h7 h8 h5 h9 t6 t7 t8 t5 b5 b6 t9 b7 b8 b9 h10 t10 t11'.split(' ');
function setLetterGroups(rows) {
  const byRow = { t: rows.top, h: rows.home, b: rows.bottom };
  const isLetter = key => !!key && /^[a-z]$/.test(key.id);
  const letters = keys => keys.filter(isLetter).map(key => key.id);
  const at = pos => byRow[pos[0]][Number(pos.slice(1))];
  const g = {};
  for (const [name, row] of [['Top', rows.top], ['Home', rows.home], ['Bottom', rows.bottom]]) {
    g['left' + name] = letters(row.slice(0, 5)).join('');
    g['right' + name] = letters(row.slice(5)).join('');
  }
  g.left = g.leftTop + g.leftHome + g.leftBottom;
  g.right = g.rightTop + g.rightHome + g.rightBottom;
  g.top = g.leftTop + g.rightTop;
  g.home = g.leftHome + g.rightHome;
  g.bottom = g.leftBottom + g.rightBottom;
  LETTERS = g;
  LEFT_ORDER = letters(LEFT_UNLOCK.map(at));
  RIGHT_ORDER = letters(RIGHT_UNLOCK.map(at));
  ORDER = [...LEFT_ORDER, ...RIGHT_ORDER];
  KB_LETTERS = [...g.top + g.home + g.bottom];
}

const charKey = (pair, finger) => ({ id: pair[0], label: pair[0], shift: pair[1], finger });
const modKey = (id, label, w, finger = 'th') => ({ id, label, w, finger, mod: true });
const gap = w => ({ spacer: true, w });
const fnKeys = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => modKey('F' + (from + i), 'F' + (from + i), 1));
const navKeys = (...labels) => labels.map(label => modKey(label, label, 1));
const padKey = (label, extra) => ({ ...modKey('Num' + label, label, 1), ...extra }); // numpad ids must not clash with the character keys
/* The four character rows plus modifiers, for a given layout */
function keyRows(layout, alice) {
  const row = name => parseRow(layout[name]).map((pair, i) => charKey(pair, ROW_FINGERS[name][i] || 'rp'));
  const num = row('num');
  if (alice) num[6].finger = 'li'; // on an Alice board 6 sits on the left half
  const extra = layout.extra ? [charKey(parseRow(layout.extra)[0], 'lp')] : [];
  return { num, top: row('top'), home: row('home'), bottom: row('bottom'), extra };
}
/* Returns blocks -> rows -> keys. A block is one half of a split board, or
   the main section, navigation cluster or numpad of a larger one. */
function buildModel(locale, board) {
  const layout = LAYOUTS[locale] || LAYOUTS.us;
  TWIN = null;
  const alice = board === 'alice';
  const k = keyRows(layout, alice);
  const iso = !!layout.extra;
  const wide = board === 'std65' || board === 'c75';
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
    if (board === 'c75') {
      rows.unshift([modKey('Esc', 'Esc', 1, 'lp'), ...fnKeys(1, 12), ...navKeys('PrtSc', 'Pause', 'Ins')]);
    } else if (board === 'tkl' || board === 'full') {
      rows.unshift([modKey('Esc', 'Esc', 1, 'lp'), gap(1), ...fnKeys(1, 4), gap(0.5), ...fnKeys(5, 8), gap(0.5), ...fnKeys(9, 12)]);
      halves.push([
        navKeys('PrtSc', 'ScrLk', 'Pause'),
        navKeys('Ins', 'Home', 'PgUp'),
        navKeys('Del', 'End', 'PgDn'),
        [gap(3)],
        [gap(1), modKey('Up', '↑', 1), gap(1)],
        [modKey('Left', '←', 1), modKey('Down', '↓', 1), modKey('Right', '→', 1)],
      ]);
    }
    if (board === 'full') {
      halves.push([
        [gap(4)],
        [padKey('Lk'), padKey('/'), padKey('*'), padKey('-')],
        [padKey('7'), padKey('8'), padKey('9'), padKey('+', { tall: true })],
        [padKey('4'), padKey('5'), padKey('6'), gap(1)],
        [padKey('1'), padKey('2'), padKey('3'), padKey('Enter', { tall: true })],
        [padKey('0', { w: 2 }), padKey('.'), gap(1)],
      ]);
    }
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
    // Alice boards repeat the last left-hand key of the bottom row (B on QWERTY) on the right half
    TWIN = k.bottom[4].id;
    const twin = { id: TWIN + '2', label: TWIN, finger: 'ri', dup: true };
    const starts = [7, 6.5, 6.75, shiftL + (iso ? 1 : 0) + 4]; // where right-half rows begin on a staggered board
    const min = Math.min(...starts);
    const right = [
      [gap(starts[0] - min), ...k.num.slice(7), modKey('Backspace', 'Backspace', 2, 'rp')],
      [gap(starts[1] - min), ...k.top.slice(5), ...(iso ? [modKey('Enter', 'Enter', 1.5, 'rp')] : [])],
      [gap(starts[2] - min), ...k.home.slice(5), iso ? modKey('Enter2', '', 1.25, 'rp') : modKey('Enter', 'Enter', 2.25, 'rp')],
      [gap(starts[3] - min), twin, ...k.bottom.slice(5), modKey('ShiftR', 'Shift', 2.75, 'rp')],
      [gap(0.5), modKey('SpaceR', '', 2.25), modKey('AltR', 'Alt', 1.25), modKey('CtrlR', 'Ctrl', 1.25)],
    ];
    halves = [left, right];
  }
  // derived lookups
  FINGER_OF = {}; CHAR_KEY = { ' ': { key: 'Space', shift: false } }; KEY_POS = {};
  halves.flat(2).forEach(key => {
    if (key.spacer) return;
    FINGER_OF[key.id] = key.finger;
    if (key.mod || key.dup) return; // the twin types the same letter as the original
    CHAR_KEY[key.id] = { key: key.id, shift: false };
    if (key.shift && !CHAR_KEY[key.shift]) CHAR_KEY[key.shift] = { key: key.id, shift: true };
  });
  // positions on a plain staggered board, used for "up and to the left of F" style tips
  const plain = keyRows(layout, false);
  [[1.5, plain.top], [1.75, plain.home], [(iso ? 1.25 : 2.25), [...plain.extra, ...plain.bottom]], [0, plain.num]].forEach(([x0, row], idx) => {
    const r = [1, 2, 3, 0][idx];
    row.forEach((key, i) => { KEY_POS[key.id] = { r, x: x0 + i + 0.5 }; });
  });
  const homeKey = i => plain.home[i].id;
  HOME_OF = { lp: homeKey(0), lr: homeKey(1), lm: homeKey(2), li: homeKey(3), ri: homeKey(6), rm: homeKey(7), rr: homeKey(8), rp: homeKey(9) };
  setLetterGroups(plain);
  return halves;
}

let keyEls = {};
function buildKeyboard() {
  const halves = buildModel(state.settings.locale, state.settings.board);
  const kb = $('keyboard');
  kb.innerHTML = '';
  const split = state.settings.board === 'alice';
  kb.classList.toggle('split', split);
  kb.classList.toggle('blocks', !split && halves.length > 1);
  kb.dataset.board = state.settings.board;
  keyEls = {};
  halves.forEach((rows, hi) => {
    const half = document.createElement('div');
    half.className = 'kb-half' + (split ? (hi ? ' r' : ' l') : '');
    rows.forEach(row => {
      const r = document.createElement('div');
      r.className = 'kb-row' + (row[0].id === 'Esc' ? ' fn-row' : '');
      row.forEach(k => {
        const el = document.createElement('div');
        if (k.spacer) {
          if (k.w > 0) { el.className = 'key spacer'; el.style.setProperty('--w', k.w); r.appendChild(el); }
          return;
        }
        el.className = 'key' + (k.mod ? ' mod' : '') + (k.tall ? ' tall' : '') + (k.id === HOME_OF.li || k.id === HOME_OF.ri ? ' bump' : '');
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
  const info = ch == null || view === 'setup' ? null : CHAR_KEY[ch]; // the setup preview highlights nothing
  if (!info) { hint.textContent = ''; return; }
  const f = FINGER_OF[info.key];
  nextKeyEls = [keyEls[info.key]];
  if (ch === ' ' && keyEls.SpaceR) nextKeyEls.push(keyEls.SpaceR); // split board: either spacebar
  const twin = info.key === TWIN ? keyEls[TWIN + '2'] : null; // Alice: one key sits on both halves
  if (twin) nextKeyEls.push(twin);
  let txt = `<b>${ch === ' ' ? 'Space' : escapeHtml(ch)}</b> with your ${FINGER_NAME[f]}`;
  if (twin) txt += `, or your right index finger on the right-half ${TWIN.toUpperCase()}`;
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
    const st = state.keys[id === TWIN + '2' ? TWIN : id];
    const pct = el.querySelector('.pct');
    if (!state.settings.heat || !st || st.h < 5) { el.style.removeProperty('--heat'); if (pct) pct.textContent = ''; return; }
    const acc = 1 - st.m / st.h;
    const t = Math.max(0, Math.min(1, (acc - 0.85) / 0.15));
    el.style.setProperty('--heat', `hsl(${Math.round(t * 140)} 40% ${30 + t * 8}%)`);
    if (pct) pct.textContent = Math.round(acc * 100);
  });
}
