'use strict';
/* =====================================================================
   PENJAGA BUMI SARABA KAWA
   Perayaan Hari Jadi (HUT) Kabupaten Tabalong ke-61 — 1 Desember 2026
   "SDM Unggul, Ekonomi Tumbuh, Tabalong Tangguh"
   HTML5 Canvas + Vanilla JS, tanpa library eksternal.
   ===================================================================== */

/* ---------- 1. KONFIGURASI ASET (folder ./assets/) ----------
   Jika sebuah file belum ada, game otomatis menggambar ilustrasi vektor
   (Canvas Vector Fallback) sehingga tetap 100% bisa dimainkan.
   'talawang_diam' bersifat opsional (Talawang yang berdiri di ujung baris). */
const ASSETS_CONFIG = {
  bg_taman:       './assets/bg_taman.png',
  penjaga_obor:   './assets/penjaga_obor.png',
  unit_karet:     './assets/unit_karet.png',
  unit_durian:    './assets/unit_durian.png',
  unit_perisai:   './assets/unit_perisai.png',
  unit_meriam:    './assets/unit_meriam.png',
  musuh_ulat:     './assets/musuh_ulat.png',
  musuh_asap:     './assets/musuh_asap.png',
  musuh_bos:      './assets/musuh_bos.png',
  item_getah:     './assets/item_getah.png',
  proyektil_biji: './assets/proyektil_biji.png',
  talawang_rol:   './assets/talawang_rol.png',
  talawang_diam:  './assets/talawang_diam.png'
};

/* ---------- 2. KONFIGURASI GRID ---------- */
const GRID_CONFIG = { rows: 5, cols: 9, offsetX: 340, offsetY: 165, cellWidth: 88, cellHeight: 92 };

const GAME_W = 1200, GAME_H = 675, TAU = Math.PI * 2;

const CFG = {
  startGetah: 150,
  getahValue: 25,
  getahLifetime: 7,          // detik sebelum getah otomatis terambil
  skyDropInterval: 9,
  prepTime: 10,
  intermission: 10,
  talawangX: 275,
  talawangSpeed: 550,
  talawangBossDamage: 300,
  loseX: 205,                // musuh yang mencapai x ini menyentuh Tugu Obor
  shovelRefund: 0.5,
  drawLawn: true,            // set false jika bg_taman sudah memuat petak rumput yang sejajar dengan GRID_CONFIG
  hudGetahTarget: { x: 402, y: 50 },
  flame: { x: 217, y: 92 }   // posisi api Tugu Obor di bg_taman (untuk percikan api)
};

const UNIT_DEFS = {
  karet:   { key: 'unit_karet',   name: 'Pohon Karet',    cost: 50,  cooldown: 5,  hp: 100, w: 82, h: 90, interval: 8 },
  durian:  { key: 'unit_durian',  name: 'Durian Tanjung', cost: 100, cooldown: 6,  hp: 120, w: 82, h: 82, fireInterval: 1.6, damage: 25, projSpeed: 440 },
  perisai: { key: 'unit_perisai', name: 'Perisai Dayak',  cost: 125, cooldown: 12, hp: 650, w: 72, h: 84 },
  meriam:  { key: 'unit_meriam',  name: 'Meriam Bambu',   cost: 175, cooldown: 18, hp: 999, w: 88, h: 68, fuse: 1.2, damage: 500, radius: 1.5 }
};
const UNIT_ORDER = ['karet', 'durian', 'perisai', 'meriam'];

const ENEMY_DEFS = {
  ulat: { key: 'musuh_ulat', name: 'Hama Ulat Kebun',     hp: 120,  speed: 22, dps: 20, score: 100,  w: 84, h: 74, scale: 1,   hitHalf: 24, flipImg: true,  float: false, yOff: 8 },
  asap: { key: 'musuh_asap', name: 'Monster Kabut Asap',  hp: 85,   speed: 45, dps: 15, score: 150,  w: 78, h: 74, scale: 1,   hitHalf: 26, flipImg: false, turn: .5,  float: true,  yOff: 0 },
  bos:  { key: 'musuh_bos',  name: 'Raja Kabut Berduri',  hp: 1400, speed: 16, dps: 45, score: 1500, w: 92, h: 62, scale: 1.6, hitHalf: 58, flipImg: false, turn: .45, float: false, yOff: 10, boss: true }
};

const WAVES = [
  { groups: [{ type: 'ulat', count: 6 }], duration: 44, banner: 'GELOMBANG 1', cls: '' },
  { groups: [{ type: 'ulat', count: 6 }, { type: 'asap', count: 5 }], duration: 56, banner: 'Gelombang Kabut Mendekat!', cls: 'warn' },
  { groups: [{ type: 'ulat', count: 8 }, { type: 'asap', count: 7 }, { type: 'bos', count: 1 }], duration: 72, banner: 'GELOMBANG TERAKHIR: RAJA KABUT MUNCUL!', cls: 'danger' }
];

const DIALOG_PAGES = [
  'Selamat datang di Taman Giat Tanjung! Hama dan kabut asap mengancam Tugu Obor kita menjelang perayaan HUT Tabalong ke-61!',
  'Kumpulkan Tetes Getah Karet, tanam Durian Tanjung & Perisai Dayak untuk menjaga api tetap menyala. Saraba Kawa!'
];

/* ---------- 3. UTILITAS ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const rowY = r => GRID_CONFIG.offsetY + r * GRID_CONFIG.cellHeight + GRID_CONFIG.cellHeight / 2;
const colX = c => GRID_CONFIG.offsetX + c * GRID_CONFIG.cellWidth + GRID_CONFIG.cellWidth / 2;
function cellAt(x, y) {
  const g = GRID_CONFIG;
  const c = Math.floor((x - g.offsetX) / g.cellWidth), r = Math.floor((y - g.offsetY) / g.cellHeight);
  if (r < 0 || r >= g.rows || c < 0 || c >= g.cols) return null;
  return { row: r, col: c };
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/* ---------- 4. IMAGE PRELOADER ---------- */
class AssetLoader {
  constructor(cfg) { this.cfg = cfg; this.images = {}; this.total = Object.keys(cfg).length; this.done = 0; }
  load(onProgress) {
    return Promise.all(Object.entries(this.cfg).map(([key, src]) => new Promise(resolve => {
      const img = new Image();
      const finish = ok => { if (ok && img.naturalWidth > 0) this.images[key] = img; this.done++; if (onProgress) onProgress(this.done, this.total); resolve(); };
      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      img.src = src;
    })));
  }
  get loadedCount() { return Object.keys(this.images).length; }
}

/* ---------- 5. CANVAS VECTOR FALLBACK ----------
   Setiap fungsi menggambar di koordinat lokal (0,0) = pusat kotak w x h. */
const FB = {};
function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
function paint(ctx, fill, stroke, lw) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function face(ctx, x, y, s, mood) {
  ctx.fillStyle = '#2b1a0e'; circ(ctx, x - s * .35, y, s * .11); ctx.fill(); circ(ctx, x + s * .35, y, s * .11); ctx.fill();
  ctx.fillStyle = 'rgba(255,110,110,.45)'; ell(ctx, x - s * .62, y + s * .22, s * .14, s * .09); ctx.fill(); ell(ctx, x + s * .62, y + s * .22, s * .14, s * .09); ctx.fill();
  ctx.strokeStyle = '#2b1a0e'; ctx.lineWidth = Math.max(1.5, s * .08); ctx.lineCap = 'round';
  if (mood === 'o') { ell(ctx, x, y + s * .38, s * .11, s * .15); ctx.fillStyle = '#7a2a1a'; ctx.fill(); }
  else if (mood === 'angry') {
    ctx.beginPath(); ctx.moveTo(x - s * .6, y - s * .3); ctx.lineTo(x - s * .15, y - s * .12); ctx.moveTo(x + s * .6, y - s * .3); ctx.lineTo(x + s * .15, y - s * .12); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y + s * .55, s * .25, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
  } else { ctx.beginPath(); ctx.arc(x, y + s * .12, s * .26, .15 * Math.PI, .85 * Math.PI); ctx.stroke(); }
}
function flame(ctx, x, y, s, t) {
  const f = Math.sin(t * 12) * .06 + Math.sin(t * 7.3) * .05;
  ctx.save(); ctx.translate(x, y); ctx.scale(s * (1 + f * .5), s * (1 + f));
  ctx.beginPath(); ctx.moveTo(0, -60); ctx.bezierCurveTo(22, -34, 34, -20, 28, 2); ctx.bezierCurveTo(24, 20, 10, 26, 0, 26);
  ctx.bezierCurveTo(-10, 26, -24, 20, -28, 2); ctx.bezierCurveTo(-34, -20, -16, -34, 0, -60); paint(ctx, '#ff8a1f', '#a63a00', 3);
  ctx.beginPath(); ctx.moveTo(0, -30); ctx.bezierCurveTo(14, -14, 18, -6, 14, 8); ctx.bezierCurveTo(10, 18, -10, 18, -14, 8);
  ctx.bezierCurveTo(-18, -6, -8, -16, 0, -30); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.restore();
}

FB.unit_karet = (ctx, w, h, o) => {
  ctx.rotate(Math.sin((o.t || 0) * 2) * .025);
  ctx.beginPath(); ctx.moveTo(-.34 * w, .46 * h); ctx.quadraticCurveTo(-.1 * w, .28 * h, -.14 * w, -.05 * h); ctx.lineTo(-.1 * w, -.32 * h);
  ctx.lineTo(.1 * w, -.32 * h); ctx.lineTo(.15 * w, -.05 * h); ctx.quadraticCurveTo(.12 * w, .28 * h, .34 * w, .46 * h); ctx.closePath(); paint(ctx, '#8a5a33', '#3b2412', 2);
  [[-.3, -.36, -.6], [-.16, -.47, -.3], [.16, -.47, .3], [.3, -.36, .6], [0, -.5, 0]].forEach(([lx, ly, a]) => {
    ctx.save(); ctx.translate(lx * w, ly * h); ctx.rotate(a); ell(ctx, 0, 0, .15 * w, .07 * h); paint(ctx, '#4fa23a', '#2c6b22', 1.5); ctx.restore();
  });
  face(ctx, 0, -.02 * h, w * .2);
  ctx.fillStyle = '#9a9a9a'; ctx.fillRect(.1 * w, .04 * h, .12 * w, .04 * h);
  ctx.beginPath(); ctx.arc(.3 * w, .22 * h, .15 * w, 0, Math.PI); ctx.closePath(); paint(ctx, '#a8743a', '#3b2412', 2);
  ell(ctx, .3 * w, .22 * h, .15 * w, .04 * h); paint(ctx, '#f5b82e', '#3b2412', 1.5);
};
FB.unit_durian = (ctx, w, h, o) => {
  const r = .36 * w, n = 16;
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, rr = i % 2 ? r * .8 : r * 1.08; ctx.lineTo(Math.cos(a) * rr, .05 * h + Math.sin(a) * rr); }
  ctx.closePath(); paint(ctx, '#7ca83a', '#3f5a1a', 2);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-.04 * w, -.46 * h, .08 * w, .12 * h);
  ctx.fillStyle = '#6c9430'; circ(ctx, 0, .05 * h, r * .78); ctx.fill();
  face(ctx, .02 * w, .02 * h, w * .2, 'o');
  ctx.fillStyle = '#5f8f2a'; ell(ctx, -.3 * w, .38 * h, .1 * w, .05 * h); ctx.fill(); ell(ctx, .1 * w, .42 * h, .1 * w, .05 * h); ctx.fill();
};
FB.unit_perisai = (ctx, w, h) => {
  ctx.fillStyle = '#8a5a33'; ell(ctx, -.2 * w, .44 * h, .1 * w, .05 * h); ctx.fill(); ell(ctx, .2 * w, .44 * h, .1 * w, .05 * h); ctx.fill();
  circ(ctx, 0, -.02 * h, .45 * w); paint(ctx, '#8a5a33', '#3b2412', 3);
  circ(ctx, 0, -.02 * h, .37 * w); paint(ctx, '#b3271f', '#6a1710', 2);
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.arc(Math.cos(a) * .22 * w, -.02 * h + Math.sin(a) * .22 * w, .09 * w, a, a + 4); ctx.stroke(); }
  circ(ctx, 0, -.02 * h, .3 * w); ctx.strokeStyle = '#f2c14e'; ctx.stroke();
  ell(ctx, 0, -.02 * h, .15 * w, .17 * h); paint(ctx, '#a8743a', '#3b2412', 1.5);
  face(ctx, 0, -.04 * h, w * .17);
};
FB.unit_meriam = (ctx, w, h, o) => {
  ctx.save(); ctx.rotate(-.22);
  ctx.fillStyle = '#d8a63a'; circ(ctx, -.12 * w, .3 * h, .17 * w); ctx.fill(); ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 2; ctx.stroke();
  circ(ctx, .1 * w, .32 * h, .15 * w); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(-.4 * w, -.2 * h, .74 * w, .4 * h); paint(ctx, '#58b042', '#2c5c1a', 2.5);
  ctx.fillStyle = '#c0392b'; ctx.fillRect(-.06 * w, -.2 * h, .1 * w, .4 * h); ctx.fillRect(.2 * w, -.2 * h, .08 * w, .4 * h);
  ell(ctx, .34 * w, 0, .09 * w, .2 * h); paint(ctx, '#3d2a1a', '#c0392b', 3);
  face(ctx, -.18 * w, -.02 * h, w * .13);
  ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-.36 * w, -.2 * h); ctx.quadraticCurveTo(-.46 * w, -.34 * h, -.42 * w, -.42 * h); ctx.stroke();
  const t = o.t || 0; ctx.fillStyle = (Math.sin(t * 30) > 0) ? '#ffd23f' : '#ff7a1a'; circ(ctx, -.42 * w, -.42 * h, 4 + (o.fuse ? 2 : 0)); ctx.fill();
  ctx.restore();
};
FB.musuh_ulat = (ctx, w, h, o) => {
  const t = o.t || 0;
  const segs = [[.36, .12], [.2, .14], [.03, .17], [-.2, .2]];
  segs.forEach(([x, r], i) => {
    const y = .1 * h + Math.sin(t * 8 + i) * .03 * h;
    ctx.strokeStyle = '#2f5a1e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x * w - 3, y + r * w); ctx.lineTo(x * w - 5, y + r * w + 6); ctx.moveTo(x * w + 3, y + r * w); ctx.lineTo(x * w + 5, y + r * w + 6); ctx.stroke();
    circ(ctx, x * w, y, r * w); paint(ctx, i % 2 ? '#8fcf4a' : '#79bd3a', '#2f5a1e', 2);
  });
  const hx = -.2 * w, hy = .1 * h + Math.sin(t * 8 + 3) * .03 * h;
  ctx.strokeStyle = '#2f5a1e'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(hx - 6, hy - .18 * w); ctx.lineTo(hx - 10, hy - .3 * w); ctx.moveTo(hx + 6, hy - .18 * w); ctx.lineTo(hx + 12, hy - .3 * w); ctx.stroke();
  ell(ctx, hx, hy - .18 * w, .16 * w, .06 * w, -.1); paint(ctx, '#4fa23a', '#2f5a1e', 1.5);
  face(ctx, hx, hy - .02 * w, w * .2, 'angry');
};
FB.musuh_asap = (ctx, w, h, o) => {
  const t = o.t || 0;
  ctx.fillStyle = '#6b6e75'; ctx.strokeStyle = '#2c2f36'; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + Math.sin(t * 2 + i) * .1; circ(ctx, Math.cos(a) * .27 * w, Math.sin(a) * .2 * h, .17 * w); ctx.fill(); ctx.stroke(); }
  circ(ctx, 0, 0, .3 * w); ctx.fillStyle = '#7b7e86'; ctx.fill();
  [-1, 1].forEach(s => {
    ell(ctx, s * .13 * w, -.05 * h, .08 * w, .06 * h, s * -.4); paint(ctx, '#ffb020', '#2c2f36', 1.5);
    circ(ctx, s * .13 * w, -.04 * h, .02 * w); ctx.fillStyle = '#222'; ctx.fill();
    ctx.strokeStyle = '#2c2f36'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s * .22 * w, -.16 * h); ctx.lineTo(s * .06 * w, -.09 * h); ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(0, .2 * h, .09 * w, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
  ctx.fillStyle = 'rgba(100,104,112,.8)'; circ(ctx, -.42 * w, .24 * h, .05 * w); ctx.fill(); circ(ctx, -.48 * w, .3 * h, .03 * w); ctx.fill();
};
FB.musuh_bos = (ctx, w, h, o) => {
  const t = o.t || 0;
  ctx.fillStyle = '#34373e'; ctx.strokeStyle = '#15171b'; ctx.lineWidth = 2.5;
  [[-.3, .2, .24], [.3, .2, .24], [0, .05, .32], [-.15, -.15, .22], [.18, -.15, .22], [0, -.28, .2]].forEach(([x, y, r]) => { circ(ctx, x * w, y * h + Math.sin(t * 2 + x) * 2, r * w); ctx.fill(); ctx.stroke(); });
  ctx.strokeStyle = '#2f8a2f'; ctx.lineWidth = 5;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath(); for (let i = 0; i <= 24; i++) { const x = (-.5 + i / 24) * w, y = (.22 + k * .06) * h + Math.sin(i * .9 + k * 2) * .06 * h; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
  }
  ctx.fillStyle = '#cfd47a';
  for (let i = 0; i < 10; i++) { const x = (-.45 + i * .1) * w, y = .22 * h + Math.sin(i * 2.4) * .06 * h; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x, y - 9); ctx.lineTo(x + 3, y); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(-.2 * w, -.4 * h); ctx.lineTo(-.14 * w, -.55 * h); ctx.lineTo(-.06 * w, -.42 * h); ctx.lineTo(0, -.58 * h); ctx.lineTo(.06 * w, -.42 * h); ctx.lineTo(.14 * w, -.55 * h); ctx.lineTo(.2 * w, -.4 * h); ctx.closePath(); paint(ctx, '#6a4a2a', '#2a1a0a', 2);
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.moveTo(0, -.52 * h); ctx.lineTo(.04 * w, -.44 * h); ctx.lineTo(0, -.36 * h); ctx.lineTo(-.04 * w, -.44 * h); ctx.fill();
  [[-.14, -.08], [.14, -.08], [0, .02]].forEach(([x, y]) => { ell(ctx, x * w, y * h, .07 * w, .045 * h); paint(ctx, '#ffd23f', '#15171b', 1.5); circ(ctx, x * w, y * h, 2.2); ctx.fillStyle = '#111'; ctx.fill(); });
  ctx.strokeStyle = '#15171b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, .2 * h, .1 * w, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
};
FB.item_getah = (ctx, w, h) => {
  ctx.beginPath(); ctx.moveTo(0, -.46 * h); ctx.bezierCurveTo(.08 * w, -.3 * h, .3 * w, -.1 * h, .3 * w, .1 * h); ctx.bezierCurveTo(.3 * w, .28 * h, .16 * w, .34 * h, 0, .34 * h);
  ctx.bezierCurveTo(-.16 * w, .34 * h, -.3 * w, .28 * h, -.3 * w, .1 * h); ctx.bezierCurveTo(-.3 * w, -.1 * h, -.08 * w, -.3 * h, 0, -.46 * h);
  const g = ctx.createRadialGradient(-.08 * w, -.02 * h, 2, 0, .06 * h, .36 * w); g.addColorStop(0, '#fff0a0'); g.addColorStop(.5, '#f7b92a'); g.addColorStop(1, '#d9861a'); paint(ctx, g, '#8a4f12', 2);
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ell(ctx, -.12 * w, -.08 * h, .05 * w, .1 * h, .3); ctx.fill();
  ctx.beginPath(); ctx.arc(0, .28 * h, .34 * w, 0, Math.PI); ctx.closePath(); paint(ctx, '#a8743a', '#3b2412', 2);
};
FB.proyektil_biji = (ctx, w, h) => {
  [[-.2, .05, -.3], [.12, -.08, .4], [.08, .16, .1]].forEach(([x, y, r]) => { ell(ctx, x * w, y * h, .24 * w, .17 * h, r); paint(ctx, '#7a4a2a', '#3b2412', 1.5); });
};
FB.talawang_diam = (ctx, w, h) => {
  ctx.fillStyle = '#6b4524'; ctx.fillRect(-.3 * w, .36 * h, .18 * w, .12 * h); ctx.fillRect(.12 * w, .36 * h, .18 * w, .12 * h);
  ctx.beginPath(); ctx.moveTo(0, -.48 * h); ctx.lineTo(.36 * w, -.24 * h); ctx.lineTo(.36 * w, .26 * h); ctx.lineTo(0, .44 * h); ctx.lineTo(-.36 * w, .26 * h); ctx.lineTo(-.36 * w, -.24 * h); ctx.closePath(); paint(ctx, '#b3271f', '#7a4a22', 5);
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(-.12 * w, -.14 * h, .1 * w, 0, 4.5); ctx.stroke(); ctx.beginPath(); ctx.arc(.12 * w, -.14 * h, .1 * w, -1.4, 3.1); ctx.stroke();
  ctx.beginPath(); ctx.arc(-.12 * w, .16 * h, .1 * w, 3, 7.5); ctx.stroke(); ctx.beginPath(); ctx.arc(.12 * w, .16 * h, .1 * w, -1.5, 3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -.34 * h); ctx.lineTo(0, .32 * h); ctx.stroke();
};
FB.talawang_rol = (ctx, w, h, o) => {
  const t = o.t || 0;
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-.45 * w - i * 6, (-.3 + i * .2) * h); ctx.lineTo(-.15 * w, (-.3 + i * .2) * h); ctx.stroke(); }
  ell(ctx, 0, 0, .38 * w, .46 * h); paint(ctx, '#8a5a33', '#3b2412', 3);
  ell(ctx, 0, 0, .31 * w, .39 * h); paint(ctx, '#b3271f', '#6a1710', 2);
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) { const a = t * 12 + i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * .08 * w, Math.sin(a) * .1 * h); ctx.lineTo(Math.cos(a) * .3 * w, Math.sin(a) * .38 * h); ctx.stroke(); }
  ell(ctx, 0, 0, .12 * w, .15 * h); paint(ctx, '#a8743a', '#3b2412', 2);
};
FB.penjaga_obor = (ctx, w, h, o) => {
  const t = o.t || 0, s = h / 240;
  ctx.save(); ctx.scale(s, s);
  ctx.fillStyle = '#6b4524'; ctx.fillRect(-34, 40, 28, 78); ctx.fillRect(6, 40, 28, 78);
  ctx.fillStyle = '#3a2212'; ell(ctx, -22, 118, 20, 8); ctx.fill(); ell(ctx, 22, 118, 20, 8); ctx.fill();
  ctx.beginPath(); roundRectPath(ctx, -46, -22, 92, 80, 18); paint(ctx, '#7cba4a', '#2c5c1a', 3);
  ctx.beginPath(); ctx.moveTo(-40, -22); ctx.lineTo(-22, -22); ctx.lineTo(-10, 60); ctx.lineTo(-44, 60); ctx.closePath(); paint(ctx, '#2f5aa8', '#f2c14e', 3);
  ctx.beginPath(); ctx.moveTo(40, -22); ctx.lineTo(22, -22); ctx.lineTo(10, 60); ctx.lineTo(44, 60); ctx.closePath(); paint(ctx, '#2f5aa8', '#f2c14e', 3);
  ctx.strokeStyle = '#d9996a'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-44, -8); ctx.lineTo(-78, 28); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(44, -8); ctx.lineTo(70, -30); ctx.stroke();
  ctx.fillStyle = '#5aa33a'; ctx.fillRect(64, -92, 12, 80); ctx.strokeStyle = '#2c5c1a'; ctx.lineWidth = 2; ctx.strokeRect(64, -92, 12, 80);
  flame(ctx, 70, -112, .55, t);
  circ(ctx, 0, -58, 34); paint(ctx, '#d9996a', '#6b3a1a', 3);
  ctx.beginPath(); ctx.moveTo(-30, -48); ctx.quadraticCurveTo(0, 8, 30, -48); ctx.quadraticCurveTo(0, -30, -30, -48); paint(ctx, '#8d8d8d', '#555', 2);
  ctx.beginPath(); ctx.moveTo(-34, -72); ctx.lineTo(-30, -96); ctx.lineTo(30, -96); ctx.lineTo(34, -72); ctx.closePath(); paint(ctx, '#1b1b1b', '#000', 2);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(-33, -80, 66, 6);
  ctx.fillStyle = '#fff'; circ(ctx, -12, -62, 7); ctx.fill(); circ(ctx, 12, -62, 7); ctx.fill();
  ctx.fillStyle = '#222'; circ(ctx, -11, -62, 3.5); ctx.fill(); circ(ctx, 13, -62, 3.5); ctx.fill();
  ctx.strokeStyle = '#555'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-16, -44); ctx.quadraticCurveTo(0, -52, 16, -44); ctx.stroke();
  ell(ctx, 0, -34, 9, 6); ctx.fillStyle = '#7a2a1a'; ctx.fill();
  ctx.restore();
};
FB.bg_taman = (ctx, W, H, o) => {
  const t = o.t || 0;
  let g = ctx.createLinearGradient(0, 0, 0, H * .5); g.addColorStop(0, '#6fbdf0'); g.addColorStop(1, '#d7f0ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  [[190, 46], [620, 36], [1030, 58]].forEach(([x, y]) => { circ(ctx, x, y, 26); ctx.fill(); circ(ctx, x + 30, y + 6, 22); ctx.fill(); circ(ctx, x - 30, y + 8, 20); ctx.fill(); });
  for (let i = 0; i < 15; i++) { ctx.fillStyle = i % 2 ? '#2f7a3a' : '#3b8f45'; circ(ctx, 20 + i * 86, 200 + (i % 3) * 12, 70 + (i % 4) * 7); ctx.fill(); }
  ctx.fillStyle = '#4f9a3a'; ctx.fillRect(0, 250, W, H);
  ctx.fillStyle = '#c3b596'; ctx.fillRect(250, 300, W - 250, H - 300);
  ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 2;
  for (let x = 250; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 300); ctx.lineTo(x, H); ctx.stroke(); }
  const flags = ['#c0392b', '#f2c14e', '#3f9a3a'];
  ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(260, 150); ctx.quadraticCurveTo(700, 210, 1160, 140); ctx.stroke();
  for (let i = 0; i < 26; i++) { const k = i / 25, x = lerp(260, 1160, k), y = 150 + Math.sin(k * Math.PI) * 52 - (k > .5 ? (k - .5) * 20 : 0) + 4; ctx.fillStyle = flags[i % 3]; ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 20); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = '#8d9096'; ctx.fillRect(110, 520, 220, 26); ctx.fillStyle = '#a6a9b0'; ctx.fillRect(130, 500, 180, 22);
  ctx.beginPath(); ctx.moveTo(172, 500); ctx.lineTo(196, 178); ctx.lineTo(240, 178); ctx.lineTo(264, 500); ctx.closePath(); paint(ctx, '#b7bac1', '#5d6068', 3);
  ctx.fillStyle = '#b3271f'; ctx.fillRect(210, 260, 16, 200); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.strokeRect(210, 260, 16, 200);
  ctx.beginPath(); ctx.moveTo(176, 150); ctx.lineTo(258, 150); ctx.lineTo(246, 182); ctx.lineTo(188, 182); ctx.closePath(); paint(ctx, '#c9852e', '#5a3a1e', 3);
  flame(ctx, 217, 118, 1.1, t);
};

/* ---------- 6. SPRITE HELPER (gambar asli jika ada, vektor jika tidak) ---------- */
const Sprites = {
  assets: null,
  fxc: document.createElement('canvas'),
  fx: null,
  tc: document.createElement('canvas'),
  init(assets) { this.assets = assets; this.fxc.width = this.fxc.height = 360; this.fx = this.fxc.getContext('2d'); this.tc.width = this.tc.height = 480; },
  has(key) { return !!(this.assets && this.assets.images[key]); },
  draw(ctx, key, x, y, w, h, o) {
    o = o || {};
    const img = this.assets && this.assets.images[key];
    ctx.save(); ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
    const bottom = o.anchor === 'bottom';
    if (img) {
      const s = Math.min(w / img.naturalWidth, h / img.naturalHeight), dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      if (o.flipImg) ctx.scale(-1, 1);
      if (o.turn) this.drawTurned(ctx, img, 0, 0, img.naturalWidth, img.naturalHeight, dw, dh, bottom ? -dh : -dh / 2, o.turn);
      else ctx.drawImage(img, -dw / 2, bottom ? -dh : -dh / 2, dw, dh);
    } else {
      if (bottom) ctx.translate(0, -h / 2);
      if (o.turn && FB[key]) {
        const x = this.tc.getContext('2d'); x.clearRect(0, 0, 480, 480); x.save(); x.translate(240, 240); x.scale(3, 3); FB[key](x, w, h, o); x.restore();
        this.drawTurned(ctx, this.tc, 240 - w * 1.5, 240 - h * 1.5, w * 3, h * 3, w, h, -h / 2, o.turn);
      } else if (FB[key]) FB[key](ctx, w, h, o);
    }
    ctx.restore();
  },
  /* memutar sprite tampak depan ke kiri (theta radian) dengan memetakan irisan vertikal seperti silinder */
  drawTurned(ctx, src, sx0, sy0, sw, sh, dw, dh, dy, theta) {
    const N = 44, a0 = theta - Math.PI / 2, a1 = Math.PI / 2;
    for (let i = 0; i < N; i++) {
      const p = a0 + (a1 - a0) * i / N, q = a0 + (a1 - a0) * (i + 1) / N;
      const u0 = (Math.sin(p) + 1) / 2, u1 = (Math.sin(q) + 1) / 2;
      const x0 = Math.sin(p - theta) * dw / 2, x1 = Math.sin(q - theta) * dw / 2;
      ctx.drawImage(src, sx0 + u0 * sw, sy0, Math.max(.5, (u1 - u0) * sw), sh, x0, dy, (x1 - x0) + .7, dh);
    }
  },
  /* menggambar sprite lalu menimpa warna hanya pada piksel sprite (hit flash / retak / dll) */
  drawTinted(ctx, key, x, y, w, h, o, color, alpha) {
    const fx = this.fx;
    fx.clearRect(0, 0, 360, 360);
    this.draw(fx, key, 180, 180, w, h, o);
    fx.globalCompositeOperation = 'source-atop'; fx.globalAlpha = alpha; fx.fillStyle = color; fx.fillRect(0, 0, 360, 360);
    fx.globalAlpha = 1; fx.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.fxc, x - 180, y - 180);
  },
  drawBackground(ctx, t) {
    const img = this.assets && this.assets.images.bg_taman;
    if (img) ctx.drawImage(img, 0, 0, GAME_W, GAME_H); else FB.bg_taman(ctx, GAME_W, GAME_H, { t });
  }
};

/* ---------- 7. SOUND MANAGER (Web Audio API, 100% sintetis) ---------- */
class SoundManager {
  constructor() {
    this.ctx = null; this.enabled = true; this.musicOn = false; this.timer = null; this.step = 0; this.nextTime = 0; this.last = {};
    this.stepDur = 60 / 96 / 2;
    this.phrases = [[0, -1, 2, -1, 4, 2, -1, 1], [3, -1, 2, -1, 1, -1, 0, -1], [2, -1, 4, -1, 5, 4, -1, 2], [3, 2, 1, -1, 0, -1, -1, -1]];
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.enabled ? 0.9 : 0; this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.5; this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
      const len = this.ctx.sampleRate; this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  }
  setEnabled(v) {
    this.enabled = v;
    if (this.master) this.master.gain.setTargetAtTime(v ? 0.9 : 0, this.ctx.currentTime, 0.03);
  }
  toggle() { this.setEnabled(!this.enabled); return this.enabled; }
  tone(o) {
    if (!this.ctx) return;
    const c = this.ctx, t0 = o.at !== undefined ? o.at : c.currentTime + (o.delay || 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(o.vol, t0 + (o.att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g); g.connect(o.bus || this.sfxBus); osc.start(t0); osc.stop(t0 + o.dur + 0.05);
  }
  noise(o) {
    if (!this.ctx) return;
    const c = this.ctx, t0 = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f || 800, t0); f.Q.value = o.q || 0.8;
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(o.vol, t0 + (o.att || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus); src.start(t0); src.stop(t0 + o.dur + 0.05);
  }
  play(name) {
    if (!this.ctx || !this.enabled) return;
    const now = performance.now(), gap = { bite: 220, hit: 70, shoot: 60, collect: 40 }[name] || 0;
    if (now - (this.last[name] || 0) < gap) return;
    this.last[name] = now;
    const fn = this['sfx_' + name]; if (fn) fn.call(this);
  }
  sfx_click() { this.tone({ f: 720, f2: 520, type: 'triangle', dur: 0.07, vol: 0.18 }); }
  sfx_plant() { this.tone({ f: 150, f2: 60, type: 'sine', dur: 0.16, vol: 0.4 }); this.noise({ dur: 0.1, vol: 0.18, f: 500, type: 'lowpass' }); this.tone({ f: 330, f2: 260, type: 'triangle', dur: 0.08, vol: 0.12, delay: 0.02 }); }
  sfx_collect() { this.tone({ f: 1180, type: 'sine', dur: 0.14, vol: 0.2 }); this.tone({ f: 1760, type: 'sine', dur: 0.22, vol: 0.18, delay: 0.07 }); }
  sfx_shoot() { this.noise({ dur: 0.09, vol: 0.12, type: 'bandpass', f: 1400, f2: 700, q: 2 }); }
  sfx_hit() { this.tone({ f: 260, f2: 140, type: 'triangle', dur: 0.05, vol: 0.08 }); }
  sfx_bite() { this.tone({ f: 190, f2: 110, type: 'square', dur: 0.08, vol: 0.06 }); this.noise({ dur: 0.05, vol: 0.05, type: 'highpass', f: 1500 }); }
  sfx_error() { this.tone({ f: 200, f2: 150, type: 'sawtooth', dur: 0.14, vol: 0.1 }); }
  sfx_shovel() { this.noise({ dur: 0.14, vol: 0.2, f: 900, f2: 300 }); this.tone({ f: 200, f2: 90, type: 'triangle', dur: 0.1, vol: 0.15 }); }
  sfx_fuse() { this.noise({ dur: 1.1, vol: 0.06, type: 'highpass', f: 2500, q: 0.5 }); }
  sfx_explosion() {
    this.noise({ dur: 0.9, vol: 0.7, f: 900, f2: 90, q: 0.4 });
    this.tone({ f: 90, f2: 28, type: 'sine', dur: 0.8, vol: 0.7 });
    this.tone({ f: 160, f2: 40, type: 'sawtooth', dur: 0.4, vol: 0.18 });
  }
  sfx_roll() {
    this.noise({ dur: 1.9, vol: 0.28, f: 260, f2: 520, q: 0.6, att: 0.15 });
    for (let i = 0; i < 9; i++) this.tone({ f: 120 + (i % 2) * 30, f2: 70, type: 'triangle', dur: 0.1, vol: 0.1, delay: i * 0.2 });
  }
  sfx_warning() { this.tone({ f: 110, f2: 98, type: 'sawtooth', dur: 1.2, vol: 0.14, att: 0.1 }); this.tone({ f: 220, f2: 196, type: 'triangle', dur: 1.2, vol: 0.1, att: 0.1 }); }
  sfx_wave() { this.gong(this.ctx.currentTime, 0.2); }
  sfx_fanfare() {
    [[523.25, 0], [659.25, 0.16], [783.99, 0.32], [1046.5, 0.5], [783.99, 0.8], [1046.5, 0.95], [1318.5, 1.15]].forEach(([f, d]) => {
      this.tone({ f, type: 'triangle', dur: 0.5, vol: 0.2, delay: d }); this.tone({ f: f * 2, type: 'sine', dur: 0.35, vol: 0.06, delay: d });
    });
    this.tone({ f: 130.8, type: 'sawtooth', dur: 1.8, vol: 0.06, delay: 0.5 });
  }
  sfx_lose() { [[392, 0], [330, 0.3], [262, 0.6], [196, 0.95]].forEach(([f, d]) => this.tone({ f, f2: f * 0.97, type: 'triangle', dur: 0.6, vol: 0.2, delay: d })); }
  gong(at, vol) { this.tone({ f: 98, f2: 92, type: 'sine', dur: 2.4, vol: vol, at, att: 0.01, bus: this.sfxBus }); this.tone({ f: 98 * 2.76, type: 'sine', dur: 1.2, vol: vol * 0.3, at, bus: this.sfxBus }); }
  /* --- musik latar: melodi pentatonik bernuansa panting/gamelan --- */
  degFreq(d) { const S = [0, 2, 5, 7, 9]; return 293.66 * Math.pow(2, (S[d % 5] + 12 * Math.floor(d / 5)) / 12); }
  pluck(f, at) {
    this.tone({ f, type: 'sine', dur: 1.1, vol: 0.2, at, bus: this.musicBus });
    this.tone({ f: f * 2, type: 'triangle', dur: 0.4, vol: 0.06, at, bus: this.musicBus });
    this.tone({ f: f * 2.76, type: 'sine', dur: 0.18, vol: 0.03, at, bus: this.musicBus });
  }
  playStep(step, at) {
    const bar = Math.floor(step / 8), d = this.phrases[bar % 4][step % 8];
    if (d >= 0) this.pluck(this.degFreq(d), at);
    if (bar % 2 === 1 && step % 8 === 4) this.pluck(this.degFreq(d >= 0 ? d + 2 : 4) * 2, at + this.stepDur * 0.5);
    if (step % 8 === 0) this.tone({ f: this.degFreq([0, 0, 3, 0][bar % 4]) / 4, type: 'sine', dur: 2.2, vol: 0.2, at, att: 0.04, bus: this.musicBus });
    if (step % 32 === 0) this.gong(at, 0.1);
    if (step % 4 === 2) this.tone({ f: 900, f2: 600, type: 'triangle', dur: 0.04, vol: 0.025, at, bus: this.musicBus });
  }
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true; this.step = 0; this.nextTime = this.ctx.currentTime + 0.15;
    this.timer = setInterval(() => {
      if (!this.ctx) return;
      while (this.nextTime < this.ctx.currentTime + 0.6) { this.playStep(this.step, this.nextTime); this.nextTime += this.stepDur; this.step++; }
    }, 120);
  }
  stopMusic() { this.musicOn = false; if (this.timer) { clearInterval(this.timer); this.timer = null; } }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
}

/* ---------- 8. PARTIKEL & FLOATING TEXT ---------- */
class ParticleSystem {
  constructor() { this.list = []; }
  add(p) {
    if (this.list.length > 800) return;
    const q = Object.assign({ life: 1, vx: 0, vy: 0, g: 0, size: 4, rot: 0, vr: 0, color: '#fff', type: 'spark', grow: 0, a: 1 }, p);
    q.max = q.life; this.list.push(q);
  }
  ember(x, y) { this.add({ type: 'spark', x: x + rand(-14, 14), y: y + rand(-6, 6), vx: rand(-14, 14), vy: rand(-80, -35), life: rand(.7, 1.5), size: rand(1.5, 3.4), color: Math.random() < .5 ? '#ffb43a' : '#ffe27a', g: -4 }); }
  sparks(x, y, n, speed) { for (let i = 0; i < n; i++) { const a = rand(0, TAU), s = rand(.3, 1) * speed; this.add({ type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: rand(.3, .8), size: rand(2, 4.5), color: ['#ffd23f', '#ff8a1f', '#fff1a8'][i % 3], g: 260 }); } }
  smoke(x, y, n, color) { for (let i = 0; i < n; i++) this.add({ type: 'smoke', x: x + rand(-14, 14), y: y + rand(-10, 10), vx: rand(-30, 30), vy: rand(-60, -15), life: rand(.7, 1.4), size: rand(8, 16), grow: 22, color: color || 'rgba(90,90,96,.7)', a: .8 }); }
  puff(x, y, color, n) { for (let i = 0; i < n; i++) { const a = rand(0, TAU); this.add({ type: 'smoke', x, y, vx: Math.cos(a) * rand(20, 70), vy: Math.sin(a) * rand(20, 70) - 10, life: rand(.3, .6), size: rand(5, 10), grow: 14, color, a: .85 }); } }
  debris(x, y, n, color) { for (let i = 0; i < n; i++) { const a = rand(-Math.PI, 0); this.add({ type: 'debris', x, y, vx: Math.cos(a) * rand(60, 240), vy: Math.sin(a) * rand(80, 300), life: rand(.6, 1.2), size: rand(4, 9), color: Array.isArray(color) ? color[i % color.length] : color, g: 700, vr: rand(-12, 12), rot: rand(0, TAU) }); } }
  dust(x, y, n) { for (let i = 0; i < n; i++) this.add({ type: 'smoke', x: x + rand(-8, 8), y: y + rand(-4, 4), vx: rand(-60, -10), vy: rand(-30, -5), life: rand(.35, .7), size: rand(4, 9), grow: 16, color: 'rgba(205,185,150,.8)', a: .8 }); }
  explosion(x, y) {
    this.sparks(x, y, 46, 380); this.smoke(x, y, 20, 'rgba(70,70,76,.75)'); this.puff(x, y, 'rgba(255,150,40,.9)', 14);
    this.debris(x, y, 16, ['#58b042', '#c0392b', '#f2c14e', '#8a5a33']);
  }
  confetti(n) { const cols = ['#c0392b', '#f2c14e', '#3f9a3a', '#2f5aa8', '#fff3cf']; for (let i = 0; i < n; i++) this.add({ type: 'debris', x: rand(0, GAME_W), y: rand(-40, -5), vx: rand(-40, 40), vy: rand(40, 140), life: rand(3, 5), size: rand(6, 11), color: cols[i % cols.length], g: 35, vr: rand(-8, 8), rot: rand(0, TAU), a: 1 }); }
  update(dt) {
    for (const p of this.list) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.size += p.grow * dt; }
    this.list = this.list.filter(p => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.list) {
      const k = clamp(p.life / p.max, 0, 1); ctx.globalAlpha = clamp(k * p.a * 1.3, 0, 1);
      if (p.type === 'spark') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = p.color; circ(ctx, p.x, p.y, p.size * (.4 + k * .6)); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
      else if (p.type === 'smoke') { ctx.fillStyle = p.color; circ(ctx, p.x, p.y, Math.max(.5, p.size)); ctx.fill(); }
      else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size * .3, p.size, p.size * .6); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
  }
}

class FloatingText {
  constructor(x, y, text, color, size) { this.x = x; this.y = y; this.text = text; this.color = color || '#fff'; this.size = size || 20; this.life = 1.1; this.max = 1.1; }
  update(dt) { this.life -= dt; this.y -= 46 * dt; }
  draw(ctx) {
    const k = clamp(this.life / .45, 0, 1), pop = this.max - this.life < .12 ? 1 + (1 - (this.max - this.life) / .12) * .3 : 1;
    ctx.save(); ctx.globalAlpha = k; ctx.translate(this.x, this.y); ctx.scale(pop, pop);
    ctx.font = '900 ' + this.size + 'px "Trebuchet MS", Verdana, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(30,16,6,.95)'; ctx.strokeText(this.text, 0, 0); ctx.fillStyle = this.color; ctx.fillText(this.text, 0, 0); ctx.restore();
  }
}

/* ---------- 9. ENTITAS ---------- */
class GetahItem {
  constructor(game, x, y, value, mode) {
    this.game = game; this.x = x; this.y = y; this.value = value; this.age = 0; this.life = CFG.getahLifetime; this.done = false; this.ct = 0;
    if (mode === 'sky') { this.state = 'sky'; this.vy = 80; this.y = -30; this.groundY = rowY(Math.floor(rand(0, GRID_CONFIG.rows))) + rand(-8, 14); }
    else { this.state = 'jump'; this.vx = rand(-55, 55) || 30; this.vy = -240; this.groundY = y + rand(20, 34); }
  }
  update(dt) {
    this.age += dt;
    if (this.state === 'sky') { this.y += this.vy * dt; if (this.y >= this.groundY) { this.y = this.groundY; this.state = 'idle'; } }
    else if (this.state === 'jump') { this.vy += 760 * dt; this.x += this.vx * dt; this.y += this.vy * dt; if (this.vy > 0 && this.y >= this.groundY) { this.y = this.groundY; this.state = 'idle'; } }
    else if (this.state === 'idle') { this.life -= dt; if (this.life <= 0) this.collect(true); }
    else if (this.state === 'collect') {
      this.ct += dt / 0.45; const k = clamp(this.ct, 0, 1), e = k * k, t = CFG.hudGetahTarget;
      this.x = lerp(this.sx, t.x, e); this.y = lerp(this.sy, t.y, e);
      if (k >= 1) { this.done = true; this.game.addGetah(this.value); }
    }
  }
  collect(auto) {
    if (this.state === 'collect') return;
    this.state = 'collect'; this.ct = 0; this.sx = this.x; this.sy = this.y;
    if (!auto) this.game.sound.play('collect');
    this.game.floatText(this.x, this.y - 22, '+' + this.value, '#ffe27a', 24);
  }
  hit(px, py) { return this.state !== 'collect' && Math.hypot(px - this.x, py - this.y) < 34; }
  draw(ctx) {
    let alpha = 1, sc = 1;
    if (this.state === 'idle' && this.life < 2) alpha = .55 + .45 * Math.sin(this.age * 22);
    if (this.state === 'collect') sc = 1 - .4 * clamp(this.ct, 0, 1);
    const bob = this.state === 'idle' ? Math.sin(this.age * 4) * 2.5 : 0;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(this.x, this.y + bob); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(255,225,110,.28)'; circ(ctx, 0, 0, 25 + Math.sin(this.age * 5) * 2); ctx.fill();
    Sprites.draw(ctx, 'item_getah', 0, 0, 40, 46, { t: this.age });
    ctx.restore();
  }
}

class Projectile {
  constructor(game, x, y, row, speed, dmg) { this.game = game; this.x = x; this.y = y; this.row = row; this.vx = speed; this.dmg = dmg; this.dead = false; this.spin = 0; }
  update(dt) {
    this.x += this.vx * dt; this.spin += dt * 14;
    if (this.x > GAME_W + 30) { this.dead = true; return; }
    for (const e of this.game.enemies) {
      if (e.row !== this.row || e.state === 'dying' || e.x > GAME_W - 6) continue;
      if (this.x >= e.x - e.hitHalf && this.x <= e.x + e.hitHalf) {
        e.damage(this.dmg); this.dead = true;
        this.game.particles.puff(this.x, this.y, 'rgba(160,110,60,.9)', 4); this.game.particles.sparks(this.x, this.y, 3, 120); return;
      }
    }
  }
  draw(ctx) { Sprites.draw(ctx, 'proyektil_biji', this.x, this.y, 22, 17, { rot: this.spin }); }
}

class Unit {
  constructor(game, type, row, col) {
    this.game = game; this.type = type; this.def = UNIT_DEFS[type]; this.row = row; this.col = col;
    this.x = colX(col); this.y = rowY(row); this.hp = this.def.hp; this.maxHp = this.def.hp;
    this.alive = true; this.age = 0; this.shake = 0; this.pulse = 0; this.plantAnim = 0.3;
  }
  get ratio() { return this.hp / this.maxHp; }
  damage(d) {
    if (!this.alive) return;
    this.hp -= d; this.shake = 0.12;
    if (this.hp <= 0) { this.hp = 0; this.alive = false; this.game.particles.debris(this.x, this.y, 12, ['#8a5a33', '#58b042', '#c9852e']); this.game.particles.puff(this.x, this.y, 'rgba(120,100,70,.8)', 6); }
  }
  update(dt) { this.age += dt; if (this.shake > 0) this.shake -= dt; if (this.pulse > 0) this.pulse -= dt; if (this.plantAnim > 0) this.plantAnim -= dt; this.tick(dt); }
  tick() {}
  drawExtra() {}
  draw(ctx, alpha) {
    const d = this.def, a = alpha === undefined ? 1 : alpha;
    let sx = 0, sc = 1;
    if (this.shake > 0 || (this.type === 'perisai' && this.ratio < .25)) sx = Math.sin(this.age * 70) * 1.6;
    if (this.plantAnim > 0) sc = .6 + .4 * easeOutBack(1 - this.plantAnim / 0.3);
    if (this.pulse > 0) sc *= 1 + .13 * Math.sin((this.pulse / .25) * Math.PI);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ell(ctx, this.x, this.y + 32, 28, 8); ctx.fill();
    ctx.save(); ctx.globalAlpha = a; ctx.translate(this.x + sx, this.y + 3); ctx.scale(sc, sc);
    this.drawExtra(ctx, 'pre');
    const o = { t: this.age, fuse: this.type === 'meriam' };
    let tint = null;
    if (this.type === 'perisai') { if (this.ratio < .25) tint = ['#3a0d05', .38]; else if (this.ratio < .5) tint = ['#3a0d05', .2]; }
    if (this.type === 'meriam' && this.fuse < .7 && Math.sin(this.age * 36) > 0) tint = ['#ffffff', .6];
    if (tint) Sprites.drawTinted(ctx, d.key, 0, 0, d.w, d.h, o, tint[0], tint[1]); else Sprites.draw(ctx, d.key, 0, 0, d.w, d.h, o);
    if (this.type === 'perisai' && this.ratio < .5) this.drawCracks(ctx);
    this.drawExtra(ctx, 'post');
    ctx.restore();
    if (this.ratio < 1 && this.type !== 'meriam') {
      const bw = 40, bx = this.x - bw / 2, by = this.y + 40;
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = this.ratio > .5 ? '#7bd44a' : this.ratio > .25 ? '#f2c14e' : '#e0452c'; ctx.fillRect(bx, by, bw * this.ratio, 5);
    }
  }
  drawCracks(ctx) {
    ctx.strokeStyle = 'rgba(30,12,4,.9)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const lines = [[[-4, -30], [2, -18], [-6, -8], [3, 2]], [[14, -20], [8, -10], [16, 0]]];
    if (this.ratio < .25) lines.push([[-22, 4], [-12, 10], [-18, 22], [-6, 28]], [[18, 12], [8, 18], [14, 30]], [[-26, -14], [-16, -8]]);
    lines.forEach(l => { ctx.beginPath(); l.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); });
  }
}
class RubberTree extends Unit {
  constructor(g, t, r, c) { super(g, t, r, c); this.timer = 0; }
  tick(dt) {
    this.timer += dt;
    if (this.timer >= this.def.interval) { this.timer = 0; this.pulse = .25; this.game.spawnGetah(this.x + 6, this.y - 6, CFG.getahValue, 'jump'); }
  }
  drawExtra(ctx, phase) {
    if (phase === 'pre' && this.timer > this.def.interval - 1.3) { ctx.fillStyle = 'rgba(255,225,110,' + (.15 + .12 * Math.sin(this.age * 14)) + ')'; circ(ctx, 0, 0, 40); ctx.fill(); }
  }
}
class DurianShooter extends Unit {
  constructor(g, t, r, c) { super(g, t, r, c); this.cd = .6; }
  tick(dt) {
    this.cd -= dt;
    if (this.cd <= 0 && this.game.rowHasEnemyAhead(this.row, this.x)) {
      this.cd = this.def.fireInterval; this.pulse = .25;
      this.game.projectiles.push(new Projectile(this.game, this.x + 32, this.y - 6, this.row, this.def.projSpeed, this.def.damage));
      this.game.sound.play('shoot'); this.game.particles.puff(this.x + 34, this.y - 6, 'rgba(240,230,200,.9)', 3);
    } else if (this.cd < 0) this.cd = 0;
  }
}
class ShieldUnit extends Unit {}
class BambooCannon extends Unit {
  constructor(g, t, r, c) { super(g, t, r, c); this.fuse = this.def.fuse; }
  damage() { /* kebal sesaat */ }
  tick(dt) {
    this.fuse -= dt;
    this.game.particles.add({ type: 'spark', x: this.x - 30, y: this.y - 26, vx: rand(-30, 30), vy: rand(-90, -40), life: rand(.25, .5), size: rand(2, 4), color: Math.random() < .5 ? '#ffd23f' : '#ff7a1a', g: 200 });
    if (this.fuse <= 0 && this.alive) { this.alive = false; this.game.explode(this); }
  }
  drawExtra(ctx, phase) { if (phase === 'pre') { const k = 1 + .05 * Math.sin(this.age * 26); ctx.scale(k, k); } }
}
const UNIT_CLASSES = { karet: RubberTree, durian: DurianShooter, perisai: ShieldUnit, meriam: BambooCannon };

class Enemy {
  constructor(game, type, row) {
    this.game = game; this.type = type; this.def = ENEMY_DEFS[type]; this.row = row;
    this.x = GAME_W + 40; this.y = rowY(row) + this.def.yOff; this.hp = this.def.hp; this.maxHp = this.def.hp;
    this.hitHalf = this.def.hitHalf; this.state = 'walk'; this.flash = 0; this.t = rand(0, 5); this.phase = rand(0, TAU);
    this.deathT = 0; this.biteT = 0; this.eating = false;
  }
  update(dt) {
    this.t += dt;
    if (this.state === 'dying') { this.deathT += dt; return; }
    if (this.flash > 0) this.flash -= dt;
    const target = this.game.findUnitTarget(this);
    if (target) {
      this.eating = true; target.damage(this.def.dps * dt); target.shake = Math.max(target.shake, .06);
      this.biteT -= dt; if (this.biteT <= 0) { this.biteT = .8; this.game.sound.play('bite'); this.game.particles.puff(this.x - this.hitHalf * .7, this.y, 'rgba(200,230,120,.8)', 2); }
    } else { this.eating = false; this.x -= this.def.speed * dt; }
    const tal = this.game.talawangs[this.row];
    if (tal.state === 'idle' && this.x - this.hitHalf * .6 <= CFG.talawangX + 34) tal.trigger();
    if (this.x - this.hitHalf * .3 <= CFG.loseX && tal.state !== 'rolling') this.game.lose();
  }
  damage(d, opts) {
    if (this.state === 'dying') return;
    this.hp -= d; this.flash = .1; this.game.sound.play('hit');
    if (!(opts && opts.silent)) this.game.floatText(this.x + rand(-8, 8), this.y - 36 * this.def.scale, '-' + Math.round(d), '#ffffff', 18);
    if (this.hp <= 0) this.die();
  }
  die() {
    this.state = 'dying'; this.deathT = 0; this.hp = 0; this.game.score += this.def.score; this.game.kills++; this.game.waveKilled++;
    this.game.particles.puff(this.x, this.y, this.type === 'asap' ? 'rgba(80,80,86,.8)' : this.type === 'ulat' ? 'rgba(120,190,60,.9)' : 'rgba(60,60,66,.85)', this.def.boss ? 22 : 9);
    if (this.def.boss) { this.game.floatText(this.x, this.y - 60, 'RAJA KABUT TUMBANG!', '#ffd23f', 30); this.game.shakeT = .5; this.game.particles.sparks(this.x, this.y, 30, 300); }
  }
  draw(ctx) {
    const d = this.def; let a = 1, sc = d.scale;
    if (this.state === 'dying') { const k = clamp(this.deathT / .45, 0, 1); a = 1 - k; sc *= 1 + .25 * k; }
    const bob = d.float ? Math.sin(this.t * 3 + this.phase) * 8 : 0, lunge = this.eating ? Math.sin(this.t * 14) * 2.5 : 0;
    if (!d.float) { ctx.fillStyle = 'rgba(0,0,0,.22)'; ell(ctx, this.x, this.y + 26 * d.scale, 30 * d.scale, 8 * d.scale); ctx.fill(); }
    else { ctx.fillStyle = 'rgba(0,0,0,.14)'; ell(ctx, this.x, this.y + 36, 22, 6); ctx.fill(); }
    ctx.save(); ctx.globalAlpha = a; ctx.translate(this.x + lunge, this.y + bob);
    if (this.type === 'ulat') ctx.scale(sc * (1 + .04 * Math.sin(this.t * 7)), sc * (1 - .05 * Math.sin(this.t * 7))); else ctx.scale(sc, sc);
    const o = { t: this.t, flipImg: d.flipImg, turn: d.turn };
    if (this.flash > 0) Sprites.drawTinted(ctx, d.key, 0, 0, d.w, d.h, o, '#ffffff', .88); else Sprites.draw(ctx, d.key, 0, 0, d.w, d.h, o);
    ctx.restore();
    if (this.hp < this.maxHp && this.state !== 'dying' && !d.boss) {
      const bw = 34, bx = this.x - bw / 2, by = this.y + bob - 44;
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6); ctx.fillStyle = '#e0452c'; ctx.fillRect(bx, by, bw * clamp(this.hp / this.maxHp, 0, 1), 4);
    }
  }
}

class Talawang {
  constructor(game, row) { this.game = game; this.row = row; this.x = CFG.talawangX; this.y = rowY(row); this.state = 'idle'; this.rot = 0; this.hit = new Set(); this.dustT = 0; this.t = 0; }
  trigger() { if (this.state !== 'idle') return; this.state = 'rolling'; this.game.sound.play('roll'); this.game.floatText(this.x + 30, this.y - 40, 'TALAWANG!', '#ffd23f', 24); }
  update(dt) {
    this.t += dt;
    if (this.state !== 'rolling') return;
    this.x += CFG.talawangSpeed * dt;
    for (const e of this.game.enemies) {
      if (e.row !== this.row || e.state === 'dying' || this.hit.has(e)) continue;
      if (Math.abs(e.x - this.x) < e.hitHalf + 34) {
        this.hit.add(e);
        if (e.def.boss) e.damage(CFG.talawangBossDamage); else e.damage(99999, { silent: true });
        this.game.particles.sparks(e.x, e.y, 10, 260);
      }
    }
    this.dustT -= dt;
    if (this.dustT <= 0) { this.dustT = .03; this.game.particles.dust(this.x - 36, this.y + 30, 2); this.game.particles.sparks(this.x - 10, this.y + 34, 1, 160); }
    if (this.x > GAME_W + 90) this.state = 'used';
  }
  draw(ctx) {
    if (this.state === 'used') return;
    if (this.state === 'idle') {
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ell(ctx, this.x, this.y + 36, 26, 7); ctx.fill();
      Sprites.draw(ctx, 'talawang_diam', this.x, this.y, 54, 78, { t: this.t });
    } else Sprites.draw(ctx, 'talawang_rol', this.x - 14, this.y + Math.sin(this.t * 60) * 1.5, 120, 96, { t: this.t });
  }
}

/* ---------- 10. GAME UTAMA ---------- */
class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas'); this.ctx = this.canvas.getContext('2d');
    this.assets = new AssetLoader(ASSETS_CONFIG); Sprites.init(this.assets);
    this.sound = new SoundManager(); this.particles = new ParticleSystem();
    this.state = 'title'; this.prevState = 'title'; this.mouse = { x: -999, y: -999 }; this.time = 0; this.last = 0;
    this.emberT = 0; this.shakeT = 0; this.endTimer = 0; this.confettiT = 0; this.lawnCanvas = null;
    this.ui = new UI(this);
    this.resetWorld();
    this.loop = this.loop.bind(this);
  }
  resetWorld() {
    const g = GRID_CONFIG;
    this.units = []; this.grid = Array.from({ length: g.rows }, () => Array(g.cols).fill(null));
    this.enemies = []; this.projectiles = []; this.items = []; this.texts = [];
    this.talawangs = Array.from({ length: g.rows }, (_, r) => new Talawang(this, r));
    this.getah = CFG.startGetah; this.score = 0; this.kills = 0;
    this.cooldowns = { karet: 0, durian: 0, perisai: 0, meriam: 0 }; this.selected = null;
    this.phase = 'prep'; this.phaseTimer = CFG.prepTime; this.waveIndex = -1; this.waveTime = 0; this.schedule = []; this.spawnIdx = 0;
    this.waveTotal = 0; this.waveKilled = 0; this.skyTimer = 3; this.rowBag = []; this.endTimer = 0; this.confettiT = 0;
    this.particles.list = [];
  }
  init() {
    this.bind();
    requestAnimationFrame(this.loop);
    this.assets.load((d, t) => this.ui.setLoad('Memuat aset… ' + d + '/' + t)).then(() => {
      this.ui.drawCardArt();
      const n = this.assets.loadedCount;
      this.ui.setLoad(n === 0 ? 'Mode ilustrasi vektor aktif (taruh gambar di folder ./assets/ untuk mengganti)' : n + ' dari ' + this.assets.total + ' aset gambar dimuat' + (n < this.assets.total ? ' — sisanya memakai ilustrasi vektor' : ''));
      this.ui.enableStart();
    });
  }
  bind() {
    const c = this.canvas;
    c.addEventListener('pointermove', e => { this.mouse = this.pointerPos(e); });
    c.addEventListener('pointerleave', () => { this.mouse = { x: -999, y: -999 }; });
    c.addEventListener('pointerdown', e => { if (e.button === 2) return; this.mouse = this.pointerPos(e); this.onPointerDown(); });
    c.addEventListener('contextmenu', e => { e.preventDefault(); this.select(null); });
    document.addEventListener('pointerdown', () => this.sound.init());
    document.addEventListener('click', e => { if (e.target.closest('.btn, .card, .shovel')) this.sound.play('click'); });
    document.addEventListener('keydown', e => this.onKey(e));
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.pause(); });
  }
  pointerPos(e) { const r = this.canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * GAME_W / r.width, y: (e.clientY - r.top) * GAME_H / r.height }; }
  onKey(e) {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { if (this.ui.helpOpen) this.ui.closeHelp(); else if (this.state === 'paused') this.resume(); else if (this.selected) this.select(null); else if (this.state === 'playing') this.pause(); return; }
    if (k === 'p') { if (this.state === 'playing') this.pause(); else if (this.state === 'paused') this.resume(); return; }
    if (this.state !== 'playing') return;
    if (k >= '1' && k <= '4') this.select(UNIT_ORDER[+k - 1]); else if (k === 's') this.select('shovel');
  }

  /* --- alur permainan --- */
  startNew(withDialog) {
    this.sound.init(); this.resetWorld(); this.ui.showGame();
    this.sound.stopMusic(); this.sound.startMusic();
    if (withDialog) { this.state = 'dialog'; this.ui.openDialog(); } else this.beginPlay();
  }
  beginPlay() { this.state = 'playing'; this.phase = 'prep'; this.phaseTimer = CFG.prepTime; this.ui.hint('Kumpulkan getah dan tanam pertahananmu! Gelombang pertama segera tiba.', 4); }
  pause() { if (this.state !== 'playing') return; this.state = 'paused'; this.sound.suspend(); this.ui.showPause(true); }
  resume() { if (this.state !== 'paused') return; this.state = 'playing'; this.ui.showPause(false); this.sound.resume(); }
  toTitle() { this.state = 'title'; this.sound.stopMusic(); this.ui.showTitle(); }
  select(what) {
    if (this.state !== 'playing') return;
    this.selected = (what === this.selected) ? null : what;
    if (!this.selected) this.ui.hint('');
    else if (this.selected === 'shovel') this.ui.hint('Klik unit untuk menghapusnya (kembali 50% getah) • Klik kanan / Esc untuk batal');
    else this.ui.hint('Klik kotak rumput untuk menanam ' + UNIT_DEFS[this.selected].name + ' • Klik kanan / Esc untuk batal');
  }
  addGetah(v) { this.getah += v; this.ui.bumpGetah(); }
  floatText(x, y, text, color, size) { this.texts.push(new FloatingText(x, y, text, color, size)); }
  spawnGetah(x, y, v, mode) { this.items.push(new GetahItem(this, x, y, v, mode)); }
  spawnSky() { this.spawnGetah(rand(GRID_CONFIG.offsetX + 30, GRID_CONFIG.offsetX + GRID_CONFIG.cols * GRID_CONFIG.cellWidth - 30), -30, CFG.getahValue, 'sky'); }

  onPointerDown() {
    if (this.state !== 'playing') return;
    const m = this.mouse;
    for (let i = this.items.length - 1; i >= 0; i--) if (this.items[i].hit(m.x, m.y)) { this.items[i].collect(false); return; }
    const cell = cellAt(m.x, m.y); if (!cell || !this.selected) return;
    const occ = this.grid[cell.row][cell.col];
    if (this.selected === 'shovel') {
      if (!occ) return;
      const refund = Math.floor(occ.def.cost * CFG.shovelRefund);
      this.getah += refund; this.floatText(occ.x, occ.y - 30, '+' + refund, '#ffe27a', 24);
      this.particles.debris(occ.x, occ.y, 8, ['#8a5a33', '#6b4524']); occ.alive = false; this.sound.play('shovel'); this.select(null); return;
    }
    const def = UNIT_DEFS[this.selected], x = colX(cell.col), y = rowY(cell.row);
    if (occ) { this.floatText(x, y - 20, 'Sudah terisi', '#ffb4a8', 18); this.sound.play('error'); return; }
    if (this.cooldowns[this.selected] > 0) { this.floatText(x, y - 20, 'Belum siap', '#ffb4a8', 18); this.sound.play('error'); return; }
    if (this.getah < def.cost) { this.floatText(x, y - 20, 'Getah kurang!', '#ffb4a8', 20); this.sound.play('error'); return; }
    const u = new UNIT_CLASSES[this.selected](this, this.selected, cell.row, cell.col);
    this.units.push(u); this.grid[cell.row][cell.col] = u;
    this.getah -= def.cost; this.cooldowns[this.selected] = def.cooldown;
    this.sound.play('plant'); this.particles.dust(x + 10, y + 30, 6);
    if (this.selected === 'meriam') this.sound.play('fuse');
    this.select(null);
  }

  /* --- logika gelombang --- */
  skipWave() { if (this.state === 'playing' && (this.phase === 'prep' || this.phase === 'intermission')) this.phaseTimer = 0; }
  nextRow() { if (!this.rowBag.length) this.rowBag = shuffle(Array.from({ length: GRID_CONFIG.rows }, (_, i) => i)); return this.rowBag.pop(); }
  buildSchedule(w) {
    const list = [];
    w.groups.forEach(g => { if (g.type !== 'bos') for (let i = 0; i < g.count; i++) list.push(g.type); });
    shuffle(list);
    const n = list.length, items = list.map((type, i) => ({ type, t: Math.max(1, 2 + (w.duration - 6) * (i / Math.max(1, n - 1)) + rand(-.8, .8)) }));
    w.groups.forEach(g => { if (g.type === 'bos') for (let i = 0; i < g.count; i++) items.push({ type: 'bos', t: w.duration * .5 + i * 3 }); });
    items.sort((a, b) => a.t - b.t); items.forEach(it => { it.row = this.nextRow(); });
    return items;
  }
  startWave(i) {
    const w = WAVES[i]; this.waveIndex = i; this.phase = 'spawning'; this.waveTime = 0; this.schedule = this.buildSchedule(w); this.spawnIdx = 0;
    this.waveTotal = this.schedule.length; this.waveKilled = 0;
    this.ui.banner(w.banner, w.cls); this.sound.play(w.cls ? 'warning' : 'wave');
  }
  finishWave() {
    this.score += 300;
    if (this.waveIndex >= WAVES.length - 1) { this.win(); return; }
    this.phase = 'intermission'; this.phaseTimer = CFG.intermission;
    this.ui.banner('Gelombang ' + (this.waveIndex + 1) + ' selesai!', 'small'); this.floatText(GAME_W / 2, 330, '+300', '#ffe27a', 30);
  }
  win() {
    this.state = 'win'; this.phase = 'done'; this.select(null);
    const left = this.talawangs.filter(t => t.state === 'idle').length, bonus = left * 250; this.score += bonus; this.winBonus = { left, bonus };
    this.sound.stopMusic(); this.sound.play('fanfare'); this.confettiT = 4; this.endTimer = 1.8; this.ui.hint('');
  }
  lose() {
    if (this.state !== 'playing') return;
    this.state = 'lose'; this.select(null); this.sound.stopMusic(); this.sound.play('lose'); this.shakeT = .5; this.endTimer = 1.3;
    this.particles.smoke(CFG.flame.x, CFG.flame.y + 30, 14, 'rgba(70,70,76,.8)'); this.ui.hint('');
  }
  spawnEnemy(type, row) { this.enemies.push(new Enemy(this, type, row)); }
  rowHasEnemyAhead(row, x) { return this.enemies.some(e => e.row === row && e.state !== 'dying' && e.x > x && e.x < GAME_W - 6); }
  findUnitTarget(e) {
    const mouth = e.x - e.hitHalf * .7; let best = null;
    for (const u of this.units) { if (u.row !== e.row || !u.alive) continue; if (mouth <= u.x + 34 && mouth >= u.x - 60 && (!best || u.x > best.x)) best = u; }
    return best;
  }
  explode(u) {
    const d = u.def, g = GRID_CONFIG;
    this.sound.play('explosion'); this.shakeT = .45; this.particles.explosion(u.x, u.y); this.floatText(u.x, u.y - 50, 'MELEDAK!', '#ff9a2a', 32);
    for (const e of this.enemies) {
      if (e.state === 'dying') continue;
      if (Math.abs(e.x - u.x) <= d.radius * g.cellWidth + e.hitHalf * .4 && Math.abs(e.y - u.y) <= d.radius * g.cellHeight + 8) e.damage(d.damage, { silent: true });
    }
  }

  /* --- update --- */
  update(dt) {
    if (this.state === 'paused') return;
    this.time += dt; if (this.shakeT > 0) this.shakeT -= dt;
    this.emberT -= dt; if (this.emberT <= 0) { this.emberT = .09; this.particles.ember(CFG.flame.x, CFG.flame.y); }
    this.particles.update(dt);
    for (let i = this.texts.length - 1; i >= 0; i--) { this.texts[i].update(dt); if (this.texts[i].life <= 0) this.texts.splice(i, 1); }
    if (this.state === 'win' || this.state === 'lose') {
      if (this.state === 'win' && this.confettiT > 0) { this.confettiT -= dt; this.particles.confetti(2); }
      if (this.endTimer > 0) { this.endTimer -= dt; if (this.endTimer <= 0) this.ui.showResult(this.state); }
      return;
    }
    if (this.state !== 'playing') return;
    this.updateWorld(dt);
  }
  updateWorld(dt) {
    for (const k in this.cooldowns) if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    this.skyTimer -= dt; if (this.skyTimer <= 0) { this.skyTimer = CFG.skyDropInterval; this.spawnSky(); }
    if (this.phase === 'prep' || this.phase === 'intermission') { this.phaseTimer -= dt; if (this.phaseTimer <= 0) this.startWave(this.waveIndex + 1); }
    else if (this.phase === 'spawning') {
      this.waveTime += dt;
      while (this.spawnIdx < this.schedule.length && this.schedule[this.spawnIdx].t <= this.waveTime) { const s = this.schedule[this.spawnIdx++]; this.spawnEnemy(s.type, s.row); }
    }
    this.units.forEach(u => u.update(dt));
    this.enemies.forEach(e => e.update(dt));
    if (this.state !== 'playing') return;
    this.projectiles.forEach(p => p.update(dt));
    this.items.forEach(i => i.update(dt));
    this.talawangs.forEach(t => t.update(dt));
    for (const u of this.units) if (!u.alive && this.grid[u.row][u.col] === u) this.grid[u.row][u.col] = null;
    this.units = this.units.filter(u => u.alive);
    this.enemies = this.enemies.filter(e => !(e.state === 'dying' && e.deathT > .45));
    this.projectiles = this.projectiles.filter(p => !p.dead);
    this.items = this.items.filter(i => !i.done);
    if (this.phase === 'spawning' && this.spawnIdx >= this.schedule.length && !this.enemies.some(e => e.state !== 'dying')) this.finishWave();
  }

  /* --- render --- */
  buildLawn() {
    const g = GRID_CONFIG, w = g.cols * g.cellWidth, h = g.rows * g.cellHeight, c = document.createElement('canvas'); c.width = w + 40; c.height = h + 40;
    const x = c.getContext('2d'), ox = 20, oy = 20;
    x.fillStyle = 'rgba(0,0,0,.3)'; roundRectPath(x, ox - 6, oy - 1, w + 12, h + 14, 14); x.fill();
    roundRectPath(x, ox - 9, oy - 9, w + 18, h + 18, 14); x.fillStyle = '#6b4a2a'; x.fill();
    x.strokeStyle = '#f2c14e'; x.lineWidth = 2; roundRectPath(x, ox - 5, oy - 5, w + 10, h + 10, 10); x.stroke();
    x.save(); roundRectPath(x, ox - 3, oy - 3, w + 6, h + 6, 8); x.clip();
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let r = 0; r < g.rows; r++) for (let cc = 0; cc < g.cols; cc++) {
      const px = ox + cc * g.cellWidth, py = oy + r * g.cellHeight;
      x.fillStyle = (r + cc) % 2 ? '#6bbd3a' : '#7bcb47'; x.fillRect(px, py, g.cellWidth, g.cellHeight);
      x.strokeStyle = 'rgba(40,110,30,.35)'; x.lineWidth = 1.5;
      for (let k = 0; k < 7; k++) { const tx = px + rnd() * g.cellWidth, ty = py + 8 + rnd() * (g.cellHeight - 12); x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx - 2, ty - 6); x.moveTo(tx, ty); x.lineTo(tx + 2, ty - 5); x.stroke(); }
    }
    x.restore(); return c;
  }
  drawGhost(ctx) {
    if (this.state !== 'playing' || !this.selected) return;
    const m = this.mouse, cell = cellAt(m.x, m.y), g = GRID_CONFIG;
    if (this.selected === 'shovel') {
      if (cell && this.grid[cell.row][cell.col]) { ctx.fillStyle = 'rgba(255,70,50,.35)'; ctx.fillRect(g.offsetX + cell.col * g.cellWidth, g.offsetY + cell.row * g.cellHeight, g.cellWidth, g.cellHeight); }
      if (m.x > 0) this.drawShovelIcon(ctx, m.x + 6, m.y - 6);
      return;
    }
    if (!cell) return;
    const def = UNIT_DEFS[this.selected], occ = this.grid[cell.row][cell.col], ok = !occ && this.getah >= def.cost && this.cooldowns[this.selected] <= 0;
    ctx.fillStyle = ok ? 'rgba(255,255,255,.3)' : 'rgba(255,60,40,.32)';
    ctx.fillRect(g.offsetX + cell.col * g.cellWidth, g.offsetY + cell.row * g.cellHeight, g.cellWidth, g.cellHeight);
    if (!occ) Sprites.draw(ctx, def.key, colX(cell.col), rowY(cell.row) + 3, def.w, def.h, { alpha: .55, t: this.time });
  }
  drawShovelIcon(ctx, x, y) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(.5); ctx.lineJoin = 'round';
    ctx.fillStyle = '#8a5a33'; ctx.strokeStyle = '#2e1c0e'; ctx.lineWidth = 2.5; roundRectPath(ctx, -3, -28, 6, 34, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, 6); ctx.quadraticCurveTo(0, 2, 10, 6); ctx.lineTo(7, 26); ctx.quadraticCurveTo(0, 30, -7, 26); ctx.closePath(); ctx.fillStyle = '#c9ccd1'; ctx.fill(); ctx.stroke(); ctx.restore();
  }
  render() {
    const ctx = this.ctx; ctx.save(); ctx.clearRect(0, 0, GAME_W, GAME_H);
    if (this.shakeT > 0) ctx.translate(rand(-1, 1) * this.shakeT * 14, rand(-1, 1) * this.shakeT * 14);
    Sprites.drawBackground(ctx, this.time);
    if (CFG.drawLawn) { if (!this.lawnCanvas) this.lawnCanvas = this.buildLawn(); ctx.drawImage(this.lawnCanvas, GRID_CONFIG.offsetX - 20, GRID_CONFIG.offsetY - 20); }
    for (let r = 0; r < GRID_CONFIG.rows; r++) {
      this.talawangs[r].draw(ctx);
      this.units.filter(u => u.row === r).forEach(u => u.draw(ctx));
      this.enemies.filter(e => e.row === r).sort((a, b) => a.x - b.x).forEach(e => e.draw(ctx));
      this.projectiles.filter(p => p.row === r).forEach(p => p.draw(ctx));
    }
    this.drawGhost(ctx);
    this.items.forEach(i => i.draw(ctx));
    this.particles.draw(ctx);
    this.texts.forEach(t => t.draw(ctx));
    ctx.restore();
    if (this.state === 'playing') {
      let cur = this.selected ? 'pointer' : 'default';
      for (const i of this.items) if (i.hit(this.mouse.x, this.mouse.y)) { cur = 'pointer'; break; }
      if (this.canvas.style.cursor !== cur) this.canvas.style.cursor = cur;
    }
  }
  loop(ts) {
    const dt = this.last ? Math.min(.05, (ts - this.last) / 1000) : 0; this.last = ts;
    this.update(dt); this.render(); this.ui.update();
    requestAnimationFrame(this.loop);
  }
}

/* ---------- 11. UI (HUD, dialog, modal, layar) ---------- */
class UI {
  constructor(game) {
    this.g = game; const $ = id => document.getElementById(id); this.$ = $;
    this.stage = $('stage'); this.hud = $('hud'); this.helpOpen = false; this.helpFrom = null; this.dialogPage = 0; this.cache = {}; this.bannerTimer = 0; this.hintTimer = 0;
    this.cards = [...document.querySelectorAll('.card')].map(el => {
      const type = el.dataset.unit, def = UNIT_DEFS[type];
      el.querySelector('.card-name').textContent = def.name; el.querySelector('.card-cost b').textContent = def.cost;
      el.addEventListener('click', () => { if (this.g.state === 'playing') this.g.select(type); });
      return { el, type, def, cd: el.querySelector('.card-cd'), canvas: el.querySelector('canvas') };
    });
    $('btn-shovel').addEventListener('click', () => this.g.select('shovel'));
    $('btn-wave').addEventListener('click', () => this.g.skipWave());
    $('btn-pause').addEventListener('click', () => this.g.pause());
    $('btn-mute').addEventListener('click', () => { this.g.sound.toggle(); this.syncSound(); });
    $('btn-sound-title').addEventListener('click', () => { this.g.sound.init(); this.g.sound.toggle(); this.syncSound(); });
    $('btn-sound-pause').addEventListener('click', () => { this.g.sound.toggle(); this.syncSound(); });
    $('btn-start').addEventListener('click', () => this.g.startNew(true));
    $('btn-help').addEventListener('click', () => this.openHelp('title'));
    $('btn-help-pause').addEventListener('click', () => this.openHelp('pause'));
    $('btn-help-close').addEventListener('click', () => this.closeHelp());
    $('btn-resume').addEventListener('click', () => this.g.resume());
    $('btn-restart').addEventListener('click', () => { this.showPause(false); this.g.startNew(false); });
    $('btn-quit').addEventListener('click', () => { this.showPause(false); this.g.toTitle(); });
    $('btn-again').addEventListener('click', () => this.g.startNew(false));
    $('btn-retry').addEventListener('click', () => this.g.startNew(false));
    $('btn-win-title').addEventListener('click', () => this.g.toTitle());
    $('btn-lose-title').addEventListener('click', () => this.g.toTitle());
    $('dlg-next').addEventListener('click', () => this.nextDialog());
    this.fitStage(); window.addEventListener('resize', () => this.fitStage()); window.addEventListener('orientationchange', () => setTimeout(() => this.fitStage(), 150));
  }
  fitStage() { const s = Math.min(window.innerWidth / GAME_W, window.innerHeight / GAME_H); this.stage.style.transform = 'translate(-50%,-50%) scale(' + s + ')'; }
  setLoad(t) { this.$('load-status').textContent = t; }
  enableStart() { this.$('btn-start').disabled = false; }
  drawCardArt() {
    this.cards.forEach(c => { const x = c.canvas.getContext('2d'); x.clearRect(0, 0, 80, 80); Sprites.draw(x, c.def.key, 40, 40, 76, 76, { t: 0 }); });
    const gx = this.$('getah-icon').getContext('2d'); gx.clearRect(0, 0, 64, 64); Sprites.draw(gx, 'item_getah', 32, 32, 58, 62, { t: 0 });
  }
  show(id, v) { this.$(id).classList.toggle('hidden', !v); }
  showGame() {
    ['screen-title', 'screen-win', 'screen-lose', 'modal-pause', 'modal-help'].forEach(i => this.show(i, false));
    this.show('hud', true); this.drawCardArt(); this.$('wave-bar').style.width = '0%'; this.cache = {}; this.syncSound();
  }
  showTitle() { ['hud', 'dialog', 'boss-bar', 'banner', 'hint', 'screen-win', 'screen-lose', 'modal-pause'].forEach(i => this.show(i, false)); this.show('screen-title', true); }
  showPause(v) { this.show('modal-pause', v); this.syncSound(); }
  showResult(kind) {
    this.show('hud', false); this.show('boss-bar', false);
    if (kind === 'win') {
      this.$('win-score').textContent = this.g.score;
      const b = this.g.winBonus || { left: 0, bonus: 0 };
      this.$('win-detail').innerHTML = 'Musuh dikalahkan: ' + this.g.kills + '<br>Talawang tersisa: ' + b.left + ' (+' + b.bonus + ' bonus)';
      this.show('screen-win', true);
    } else this.show('screen-lose', true);
  }
  openHelp(from) { this.helpFrom = from; this.helpOpen = true; if (from === 'pause') this.show('modal-pause', false); this.show('modal-help', true); }
  closeHelp() { this.helpOpen = false; this.show('modal-help', false); if (this.helpFrom === 'pause' && this.g.state === 'paused') this.show('modal-pause', true); }
  syncSound() {
    const on = this.g.sound.enabled, t = 'SUARA: ' + (on ? 'ON' : 'OFF');
    this.$('btn-sound-title').textContent = t; this.$('btn-sound-pause').textContent = t; this.$('btn-mute').textContent = on ? '♪' : '✕';
  }
  bumpGetah() { const el = this.$('getah-value'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  banner(text, cls) {
    const b = this.$('banner'); b.className = cls || ''; b.textContent = text; void b.offsetWidth;
    b.classList.remove('hidden'); clearTimeout(this.bannerTimer); this.bannerTimer = setTimeout(() => b.classList.add('hidden'), 3300);
  }
  hint(text, secs) {
    const h = this.$('hint'); clearTimeout(this.hintTimer);
    if (!text) { h.classList.add('hidden'); return; }
    h.textContent = text; h.classList.remove('hidden'); if (secs) this.hintTimer = setTimeout(() => h.classList.add('hidden'), secs * 1000);
  }
  /* dialog Penjaga Obor */
  openDialog() { this.dialogPage = 0; this.show('dialog', true); this.renderDialog(); }
  renderDialog() {
    this.$('dlg-text').textContent = DIALOG_PAGES[this.dialogPage]; this.$('dlg-page').textContent = (this.dialogPage + 1) + ' / ' + DIALOG_PAGES.length;
    this.$('dlg-next').textContent = this.dialogPage < DIALOG_PAGES.length - 1 ? 'LANJUT' : 'MULAI!';
  }
  nextDialog() {
    if (this.dialogPage < DIALOG_PAGES.length - 1) { this.dialogPage++; this.renderDialog(); }
    else { this.show('dialog', false); this.g.beginPlay(); }
  }
  setText(id, v) { if (this.cache[id] !== v) { this.cache[id] = v; this.$(id).textContent = v; } }
  update() {
    const g = this.g;
    if (!this.$('dialog').classList.contains('hidden')) {
      const x = this.$('dlg-portrait').getContext('2d'); x.clearRect(0, 0, 190, 250); Sprites.draw(x, 'penjaga_obor', 95, 248, 180, 244, { anchor: 'bottom', t: g.time });
    }
    if (this.hud.classList.contains('hidden')) return;
    this.setText('getah-value', Math.floor(g.getah)); this.setText('score-value', g.score);
    this.cards.forEach(c => {
      const cd = g.cooldowns[c.type], frac = cd / c.def.cooldown;
      c.cd.style.height = (frac * 100).toFixed(1) + '%';
      c.el.classList.toggle('disabled', g.getah < c.def.cost); c.el.classList.toggle('cooling', cd > 0); c.el.classList.toggle('selected', g.selected === c.type);
    });
    this.$('btn-shovel').classList.toggle('selected', g.selected === 'shovel');
    const wl = this.$('wave-label'), bw = this.$('btn-wave'), bar = this.$('wave-bar'); let label, canSkip = false, pct = 0;
    if (g.phase === 'prep') { label = 'Persiapan: ' + Math.ceil(g.phaseTimer) + ' dtk'; canSkip = true; }
    else if (g.phase === 'intermission') { label = 'Jeda: ' + Math.ceil(g.phaseTimer) + ' dtk'; canSkip = true; pct = 100; }
    else if (g.phase === 'spawning') { label = 'Gelombang ' + (g.waveIndex + 1) + ' / ' + WAVES.length; pct = g.waveTotal ? g.waveKilled / g.waveTotal * 100 : 0; }
    else label = 'Selesai!';
    this.setText('wave-label', label); bar.style.width = pct.toFixed(0) + '%';
    bw.disabled = !canSkip || g.state !== 'playing'; bw.classList.toggle('pulse', canSkip && g.state === 'playing');
    this.setText('btn-wave', canSkip ? 'PERCEPAT GELOMBANG' : 'BERLANGSUNG…');
    const boss = g.enemies.find(e => e.def.boss && e.state !== 'dying');
    this.show('boss-bar', !!boss && (g.state === 'playing' || g.state === 'paused'));
    if (boss) this.$('boss-fill').style.width = clamp(boss.hp / boss.maxHp * 100, 0, 100).toFixed(1) + '%';
  }
}

/* ---------- 12. BOOTSTRAP ---------- */
const game = new Game();
game.init();
