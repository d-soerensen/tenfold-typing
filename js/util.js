'use strict';

// Small helpers shared by every file
const $ = id => document.getElementById(id);
const escapeHtml = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const spell = letters => [...letters].join(' ').toUpperCase(); // 'asd' -> 'A S D'

const round1 = x => Math.round(x * 10) / 10;
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const fmt = x => (x || x === 0) ? String(Math.round(x * 10) / 10) : '–';
const fmtTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
