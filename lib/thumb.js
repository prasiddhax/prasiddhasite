// Draws the automatic thumbnails: a title goes in, a picture (SVG) comes out.
// Used by the website, the admin and api/share.js, so all three always show the same picture.
// Design: Figma file "prasiddha.design - Automatic thumbnails".
//
// The choice is kept in the project's "thumbnail" or the article's "cover_url":
//   ''                       automatic, template chosen from the title
//   'auto:t=garden&n=2'      automatic, with a chosen template (t), variation (n), shorter words (w) or photo (p)
//   'https://…'              your own picture
import WIDTHS from './playfairWidths.js';

export const TEMPLATES = [['flower', 'Flower i'], ['garden', 'Garden'], ['weave', 'Pixel weave'], ['letter', 'Big letter'], ['poster', 'Poster'], ['interface', 'Interface']];

/* ---------- The saved choice ---------- */

export const readThumb = (value = '') => {
  const v = (value ?? '').trim();
  const t = { mode: 'auto', template: '', seed: 0, words: '', photo: '', url: '' };
  // The random stand-in photos the site started with count as "no picture yet".
  if (!v || /^https:\/\/picsum\.photos\//.test(v)) return t;
  if (!v.startsWith('auto:')) return { ...t, mode: 'own', url: v };
  const q = new URLSearchParams(v.slice(5));
  const template = q.get('t') ?? '';
  const photo = q.get('p') ?? '';
  return { ...t, mode: photo ? 'photo' : 'auto', template: TEMPLATES.some(([k]) => k === template) ? template : '', seed: Number(q.get('n')) || 0, words: q.get('w') ?? '', photo };
};
export const writeThumb = ({ template, seed, words, photo }) => {
  const q = new URLSearchParams();
  if (template) q.set('t', template);
  if (seed) q.set('n', String(seed));
  if (words?.trim()) q.set('w', words);
  if (photo) q.set('p', photo);
  return `auto:${q}`;
};
/** The real picture behind a thumbnail, if there is one. */
export const pictureOf = (value) => { const t = readThumb(value); return t.photo || t.url; };

const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
const random = (seed) => { let a = hash(seed); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const DESIGN = /\bui\b|\bux\b|product design|design system|\bapps?\b|web ?site|web design|dashboard|wireframe|landing page|user flow/i;
export const templateFor = ({ title, category, value }) => {
  const saved = readThumb(value).template;
  if (saved) return saved;
  const text = `${title} ${category}`;
  if (DESIGN.test(text)) return 'interface';
  if (/\bposters?\b/i.test(text)) return 'poster';
  if (/\bgardens?\b/i.test(title)) return 'garden';
  if (/\bcolou?r\b|\bpalettes?\b|\bpatterns?\b/i.test(title)) return 'weave';
  const rest = ['garden', 'weave', 'letter', 'poster', ...(INNER_I.test(title) ? ['flower', 'flower'] : [])];
  return rest[hash(`v1462 ${title}`) % rest.length];
};
/** Writes the chosen template down, so an item keeps its look when its title changes later. */
export const pinThumb = (item) => {
  const t = readThumb(item.value);
  return t.mode === 'own' ? item.value.trim() : writeThumb({ ...t, template: templateFor(item) });
};

/* ---------- Text ---------- */

const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
const LETTERS = new Map(Object.entries(WIDTHS).flatMap(([w, set]) => [...set].map((c) => [c, w / 1000])));
const TIGHT = 0.03;
/** Nepali and other joined scripts break apart when letters are pulled together. */
const JOINED = /[\u0590-\u109f\u1780-\u17ff]/;
const spacing = (s) => (JOINED.test(s) ? 0 : TIGHT);
const charWidth = (c) => LETTERS.get(c) ?? (/\p{M}|\u200d|\ufe0f/u.test(c) ? 0.16 : /\p{Extended_Pictographic}|[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/u.test(c) ? 1.25 : 0.72);
const widthOf = (s) => { const tight = spacing(s); let w = 0; for (const c of s) w += charWidth(c) - tight; return w; };
const LINE = 1.06;

/** Finds the biggest size at which the whole words fit in the box. */
const fit = (title, w, h, max) => {
  const room = w * 0.97;
  const wrap = (size, words) => {
    const lines = []; let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && widthOf(next) * size > room) { lines.push(line); line = word; } else line = next;
    }
    return [...lines, line];
  };
  const words = title.trim().split(/\s+/);
  const longest = Math.max(...words.map(widthOf));
  let size = Math.min(max, Math.floor(room / longest));
  for (; size >= 16; size--) { const lines = wrap(size, words); if (lines.length * size * LINE <= h) return { size, lines }; }
  // Only an endless word or a page-long title gets here.
  size = 16;
  const parts = words.flatMap((word) => { const out = ['']; for (const c of word) { if (widthOf(out.at(-1) + c) * size > room) out.push(''); out[out.length - 1] += c; } return out; });
  const lines = wrap(size, parts);
  const rows = Math.max(1, Math.floor(h / (size * LINE)));
  return { size, lines: lines.length > rows ? [...lines.slice(0, rows - 1), `${lines[rows - 1].slice(0, -2)}…`] : lines };
};

/* ---------- Drawing ---------- */

const n = (v) => Math.round(v * 100) / 100;
const col = (name) => (name[0] === '#' ? name : `rgb(var(--${name}))`);
const R = (x, y, w, h, c, r = 0) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${r}"` : ''} style="fill:${col(c)}"/>`;
const C = (x, y, d, c) => `<circle cx="${n(x + d / 2)}" cy="${n(y + d / 2)}" r="${n(d / 2)}" style="fill:${col(c)}"/>`;
const at = (x, y, inner, k = 1) => `<g transform="translate(${n(x)} ${n(y)})${k === 1 ? '' : ` scale(${n(k)})`}">${inner}</g>`;
const serif = (s, x, y, size, c) => `<text x="${n(x)}" y="${n(y)}" style="fill:${col(c)};font-family:${JOINED.test(s) ? "'Noto Sans Devanagari'," : ''}'Playfair Display',serif;font-style:italic;font-weight:400;font-size:${n(size)}px;letter-spacing:${n(-spacing(s) * size)}px">${esc(s)}</text>`;
const BASE = 0.945; // from the top of a line to the bottom of its letters

const MONO = 8.06; // width of one small capital, with its spacing
const label = (s, x, y, c, right) => (s ? `<text x="${n(right ? x - [...s].length * MONO + 1.3 : x)}" y="${n(y + 11)}" style="fill:${col(c)};font-family:${JOINED.test(s) ? "'Noto Sans Devanagari'," : ''}'Space Mono',monospace;font-weight:700;font-size:11px;letter-spacing:1.32px">${esc(s.toUpperCase())}</text>` : '');
const labels = (item, w, y, c, share) => {
  const year = share ? '' : item.year.trim().slice(0, 12);
  const room = Math.floor((w - 48 - (year ? year.length * MONO + 16 : 0)) / MONO);
  const cat = [...item.category.trim()];
  return label(cat.length > room ? `${cat.slice(0, room - 1).join('').trim()}…` : cat.join(''), 24, y, c) + label(year, w - 24, y, c, true);
};

const YELLOW = '#FFD700', RED = '#FF3333', BROWN = '#5C3317';
const BLOOMS = [[YELLOW, BROWN], [RED, YELLOW], ['th-white', YELLOW]];
/** One pixel flower, 24 units wide and `tall` units high. */
const flower = (x, y, k, tall, [petal, core] = BLOOMS[0], leaf = 0) => {
  const l = 30 + leaf;
  return at(x, y, R(10, 24, 4, tall - 24, 'th-stem') + R(6, l + 6, 4, 4, 'th-stem') + R(14, l, 4, 4, 'th-stem')
    + R(8, 0, 8, 24, petal) + R(0, 8, 24, 8, petal) + R(4, 4, 16, 16, petal) + R(8, 8, 8, 8, core), k);
};
const grid = (w, h) => { let d = ''; for (let x = 40; x < w; x += 40) d += `M${x} 0V${h}`; for (let y = 40; y < h; y += 40) d += `M0 ${y}H${w}`; return `<path d="${d}" style="fill:none;stroke:var(--grid)"/>`; };
const titleLines = (f, x, y, c) => f.lines.map((l, i) => serif(l, x, y + (i * LINE + BASE) * f.size, f.size, c)).join('');
/** An "i" with a letter on both sides. (Written without look-behind, which older iPhones can't read.) */
const INNER_I = /\p{L}i\p{L}/u;

const draw = {
  flower({ title, W, H, share, wide, rnd, seed }) {
    const f = fit(title, W - 48, share ? 240 : wide ? 204 : H * 0.74, share ? 150 : 84);
    const top = (share ? 340 : H - 24) - f.lines.length * f.size * LINE;
    const bloom = BLOOMS[seed ? Math.floor(rnd() * 2) : 0];
    let done = false;
    const lines = f.lines.map((l, i) => {
      const y = top + i * f.size * LINE, base = y + BASE * f.size, k = (0.8 * f.size) / 60;
      const m = done ? null : l.match(INNER_I);
      if (m) {
        done = true;
        const cut = m.index + m[0].indexOf('i', 1), x = 24 + widthOf(l.slice(0, cut)) * f.size;
        return serif(l.slice(0, cut), 24, base, f.size, 'th-ink') + flower(x, y + 0.115 * f.size, k, 60, bloom) + serif(l.slice(cut + 1), x + 0.32 * f.size, base, f.size, 'th-ink');
      }
      // No "i" anywhere: the flower stands after the last word, if there is room.
      const end = 24 + (widthOf(l) + 0.12) * f.size;
      const last = i === f.lines.length - 1 && !JOINED.test(title) && !f.lines.some((s) => INNER_I.test(s)) && end + 0.32 * f.size < W - 12;
      return serif(l, 24, base, f.size, 'th-ink') + (last ? flower(end, y + 0.115 * f.size, k, 60, bloom) : '');
    }).join('');
    return ['page', grid(W, H) + lines, 'th-ink'];
  },
  garden({ title, W, H, share, wide, rnd, chars }) {
    const f = fit(title, W - 48, share ? 120 : wide ? 112 : 200, wide ? 56 : 64);
    const count = share ? 15 : 7, step = W / count, k = 40 / 24;
    let s = '';
    for (let i = 0; i < count; i++) {
      const c = chars[i % chars.length], h = (share ? 60 : wide ? 48 : 80) + ((c * 7 + i * 5 + Math.floor(rnd() * 5)) % 11) * (share ? 9 : wide ? 5 : 12);
      s += flower(step * (i + 0.5) - 20, H - h, k, h / k, BLOOMS[(c + Math.floor(rnd() * 3)) % 3], wide ? 0 : (c % 4) * 4);
    }
    return ['tile', titleLines(f, 24, 60, 'th-ink') + s, 'th-ink', true];
  },
  weave({ title, W, H, share, wide, rnd }) {
    const cols = share ? 16 : 8, rows = share ? 4 : wide ? 2 : 5, cell = W / cols, deep = rows * 50 - (share ? 14 : 0), ch = deep / rows;
    const colours = ['th-lift', 'th-lift', 'accent', 'th-white', ...(wide ? [] : ['', '']), RED, 'th-stem'];
    let s = '';
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols / 2; x++) {
      const c = colours[Math.floor(rnd() * colours.length)];
      if (c) for (const px of [x, cols - 1 - x]) s += R(px * cell, y * ch, cell + 0.4, ch + 0.4, c);
    }
    const f = fit(title, W - 48, share ? 114 : H - deep - 62, 60);
    return ['page', `<g shape-rendering="crispEdges">${s}</g>` + titleLines(f, 24, deep + 44, 'th-ink'), 'th-ink', false, deep + 16];
  },
  letter({ title, W, H, share, wide }) {
    const first = (title.match(/[\p{L}\p{N}]\p{M}*/u)?.[0] ?? '•').toUpperCase();
    const em = widthOf(first), w = em * 560;
    if (wide) {
      // The letter stands on the right and the title keeps the left.
      const k = Math.min(420, 190 / em);
      return ['tile', serif(first, 196 + (190 - em * k) / 2, Math.max(64 + 0.71 * k, 250) + (JOINED.test(first) ? 0.1 * k : 0), k, 'accent') + titleLines(fit(title, 190, 190, 52), 24, 54, 'th-ink'), 'th-ink'];
    }
    const f = share ? fit(title, 270, 270, 74) : fit(title, W - 48, 150, 60);
    const k = share ? Math.min(760, 480 / em) : 560, x = share ? 290 + (472 - em * k) / 2 : (W - w) / 2 - 24;
    return ['tile', serif(first, x, (share ? 60 + 0.71 * k : 613) + (JOINED.test(first) ? 0.1 * k : 0), k, 'accent') + titleLines(f, 24, 58, 'th-ink'), 'th-ink'];
  },
  poster({ title, W, H, share, wide }) {
    const f = fit(title, W - 48, share ? 240 : wide ? 126 : 345, share ? 118 : wide ? 76 : 92);
    const c = 'onbutton';
    return ['accent', R(24, 24, W - 48, 6, c) + R(24, 66, W - 48, 1.5, c) + titleLines(f, 24, 82, c) + R(24, H - 58, W - 48, 1.5, c)
      + (share ? '' : label('PRASIDDHA', 24, H - 46, c))
      + at(W - 35, H - 48, R(10, 24, 4, 36, c) + R(6, 42, 4, 4, c) + R(14, 36, 4, 4, c) + `<path d="M8 0h8v4h4v4h4v8h-4v4h-4v4H8v-4H4v-4H0V8h4V4h4zM8 8v8h8V8z" style="fill:${col(c)};fill-rule:evenodd"/>`, 0.46), c, false, 40];
  },
  photo({ title, W, H, share, wide, rnd, photo }) {
    const img = (x, y, w, h) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" overflow="hidden"><rect width="${w}" height="${h}" style="fill:${col('tile')}"/><image href="${esc(photo)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/></svg>`;
    let edge = '';
    if (share) {
      for (let y = 0; y < 10; y++) edge += R(380, y * 40, 16 + Math.floor(rnd() * 3) * 20, 40.4, 'page');
      return ['page', img(396, 0, W - 396, H) + edge + titleLines(fit(title, 340, 280, 68), 24, 58, 'th-ink'), 'th-ink'];
    }
    if (wide) {
      for (let y = 0; y < 14; y++) edge += R(214, y * 20, 7 + Math.floor(rnd() * 3) * 10, 20.4, 'page');
      return ['page', img(220, 0, W - 220, H) + edge + titleLines(fit(title, 190, 190, 52), 24, 54, 'th-ink'), 'th-ink', false, 24, true];
    }
    for (let x = 0; x < 10; x++) { const d = Math.floor(rnd() * 3) * 20; if (d) edge += R(x * 40, 300 - d, 40.4, d + 2, 'page'); }
    return ['page', img(0, 0, W, 300) + edge + titleLines(fit(title, W - 48, 136, 58), 24, 342, 'th-ink'), 'th-ink', false, 316];
  },
  interface({ title, category, W, H, share, wide, chars, rnd }) {
    const kind = SCREENS.find(([test]) => test.test(title))?.[1] ?? SCREENS.find(([test]) => test.test(category))?.[1] ?? 'full';
    const bars = (count) => Array.from({ length: count }, (_, i) => 0.28 + 0.072 * ((chars[i % chars.length] * 7 + i * 3 + Math.floor(rnd() * 4)) % 11));
    const f = share ? fit(title, 230, 270, 80) : fit(title, W - 48, wide ? 84 : 125, wide ? 54 : 62);
    const art = ART[kind](bars);
    return ['ui-page', grid(W, H) + (share ? at(W - 518, 0, art, 4 / 3) : at(0, wide ? 138 : H - 300, art)) + titleLines(f, 24, share ? 54 : 52, 'th-ink'), 'th-ink'];
  },
};

/* ---------- The screens inside the Interface template (400 x 300) ---------- */

const S = 'ui-screen', M = 'ui-soft', D = 'ui-bold', A = '#FDE047', NAVY = '#1E3A8A';
const SCREENS = [
  [/design system|components?\b|library|guidelines?|ui kit/i, 'system'], [/dashboard|\badmin\b|\bcrm\b|analytics|portal/i, 'dashboard'], [/web ?site|\bweb\b|landing|\bstore\b|\bshop\b/i, 'web'],
  [/\bapps?\b|mobile|\bios\b|android/i, 'app'], [/\bflows?\b|journey|research|wireframe/i, 'flow'],
];
const lines = (x, y, widths, c, h = 5, gap = 11) => widths.map((w, i) => R(x, y + i * gap, w, h, c, 1)).join('');
const mini = (x, y, h) => flower(x, y, h / 48, 48);
const phone = (x, y, bars) => {
  let s = R(0, 0, 138, 290, S, 18) + R(49, 10, 40, 5, M, 2.5);
  if (bars) {
    s += R(14, 28, 50, 8, D, 1) + bars(6).map((h, i) => R(14 + i * 19, 120 - h * 70, 13, h * 70, i === 3 ? A : D, 1)).join('') + lines(14, 136, [110, 84], M);
    for (let i = 0; i < 3; i++) s += R(14, 170 + i * 34, 24, 24, M, 4) + lines(46, 174 + i * 34, [62, 40], M, 5, 10);
  } else {
    s += mini(14, 26, 26) + C(104, 28, 20, M) + lines(14, 64, [84, 58], D, 8, 14)
      + at(14, 98, R(0, 0, 110, 64, D, 6) + lines(10, 12, [44], S) + R(10, 38, 46, 15, A, 3) + `<path d="M77.6 0H104a6 6 0 0 1 6 6V48.3A30 30 0 0 1 77.6 0z" style="fill:${col(M)}"/>`);
    for (let i = 0; i < 3; i++) s += R(14, 174 + i * 32, 22, 22, i ? M : A, 4) + lines(44, 178 + i * 32, [60 - i * 8, 40], M, 5, 10);
  }
  return at(x, y, s);
};
const browser = (x, y, w, bars, bare) => {
  let s = R(0, 0, w, 330, S, 8) + `<path d="M0 22V8a8 8 0 0 1 8-8H${w - 8}a8 8 0 0 1 8 8V22z" style="fill:${col(M)}"/>` + [0, 1, 2].map((i) => C(10 + i * 12, 8, 7, i ? S : A)).join('') + R(60, 6, w * 0.45, 10, S, 5);
  if (bars) {
    const bw = (w - 86) / 12;
    s += R(0, 22, 54, 300, D) + [0, 1, 2, 3, 4].map((i) => R(12, 38 + i * 22, 30, 8, i === 1 ? A : M, 2)).join('')
      + [0, 1, 2].map((i) => at(68 + i * 90, 36, R(0, 0, 80, 46, M, 4) + R(9, 10, 34, 5, D, 1) + R(9, 22, [50, 38, 56][i], 12, i === 1 ? A : D, 1))).join('')
      + bars(12).map((h, i) => R(68 + i * bw, 214 - h * 116, bw - 6, h * 116, i === 7 ? A : D, 1)).join('') + R(68, 218, w - 86, 2, M) + lines(68, 234, [160, 120], M, 6, 14);
  } else {
    s += mini(18, 32, 26) + lines(18, 78, [w * 0.5, w * 0.38], D, 14, 22) + lines(18, 128, [w * 0.42, w * 0.36], M, 6, 12) + R(18, 160, 76, 22, D, 3) + R(102, 160, 60, 22, M, 3)
      + [0, 1, 2].map((i) => R(18 + (i * (w - 36)) / 3, 204, (w - 36) / 3 - 10, 90, i === 1 ? A : M, 4)).join('');
    if (!bare) { const px = w * 0.64, pw = w * 0.36 - 16; s += [0, 1, 2].map((i) => R(w - 150 + i * 36, 40, 24, 6, D, 1)).join('') + R(w - 40, 35, 28, 16, A, 3) + R(px, 74, pw, 112, D, 4) + C(px + 20, 94, 54, A) + R(px, 152, pw, 34, M); }
  }
  return at(x, y, s);
};
const toggle = (x, y, on) => R(x, y, 38, 22, on ? D : M, 11) + C(on ? x + 19 : x + 3, y + 3, 16, on ? A : S);
const step = (x, y, k, on) => {
  const d = on ? NAVY : D, m = on ? '#E0B800' : M;
  return at(x, y, R(0, 0, 88, 130, on ? A : S, 8) + [
    lines(12, 18, [50, 38], d, 7, 13) + R(12, 58, 64, 14, m, 3) + R(12, 78, 64, 14, m, 3) + R(12, 102, 64, 16, d, 3),
    R(12, 14, 64, 46, m, 4) + lines(12, 70, [56, 40], d, 6) + R(12, 102, 30, 16, d, 3) + R(46, 102, 30, 16, m, 3),
    C(26, 24, 36, d) + lines(16, 76, [56], d, 7) + lines(24, 92, [40], m, 6),
  ][k]);
};
const ART = {
  full: () => browser(24, 18, 330, null, true) + R(238, 58, 150, 300, 'ui-page', 24) + phone(244, 64),
  app: (bars) => phone(226, 44, bars) + phone(48, 8) + at(150, 196, R(0, 0, 120, 38, A, 8) + R(10, 10, 18, 18, NAVY, 5) + lines(36, 12, [66, 44], NAVY, 5, 10)),
  web: () => browser(24, 16, 420),
  dashboard: (bars) => browser(24, 16, 352, bars),
  flow: () => step(24, 24, 0) + step(156, 24, 1) + step(288, 24, 2, true) + step(156, 190, 0)
    + `<path d="M112 89h40M144 81l8 8-8 8M244 89h40M276 81l8 8-8 8M200 154v32M192 178l8 8 8-8M244 250h88V158M324 166l8-8 8 8" style="fill:none;stroke:${A};stroke-width:3"/>`,
  system: (bars) => {
    const tile = (c, r, w, h, inner) => at(24 + c * 120, 10 + r * 94, R(0, 0, 112 * w + 8 * (w - 1), h, S, 6) + inner);
    return tile(0, 0, 1, 86, serif('Aa', 22, 64, 56, D))
      + tile(1, 0, 2, 86, [D, A, RED, 'th-stem', M].map((c, i) => R(14 + i * 41, 14, 34, 34, c, 4)).join('') + lines(14, 60, [90, 60], M, 5, 10))
      + tile(0, 1, 1, 86, mini(41, 13, 60))
      + tile(1, 1, 1, 86, R(14, 14, 84, 24, D, 4) + R(14, 46, 84, 24, M, 4))
      + tile(2, 1, 1, 86, toggle(16, 16, true) + toggle(60, 16) + R(16, 60, 78, 5, M, 2.5) + R(16, 60, 48, 5, D, 2.5) + C(56, 54, 16, A))
      + tile(0, 2, 2, 130, bars(10).map((h, i) => R(14 + i * 21, 102 - h * 74, 14, h * 74 + 28, i === 6 ? A : D, 1)).join(''))
      + tile(2, 2, 1, 130, R(12, 12, 86, 40, M, 4) + lines(12, 62, [70, 52], D, 6, 12));
  },
};

/** Draws one thumbnail. `share` is the version for WhatsApp, Facebook and LinkedIn, `wide` the short one for phones. `photo` replaces the photo's address. */
export function drawThumb(item, { share = false, wide = false, photo } = {}) {
  const t = readThumb(item.value);
  const W = share ? 762 : 400, H = share ? 400 : wide ? 280 : 500;
  const title = t.words.trim() || item.title.trim() || 'Your title';
  const picture = photo ?? (t.photo || (share ? t.url : ''));
  const kind = picture ? 'photo' : templateFor(item);
  const letters = [...title.toLowerCase()].filter((c) => /[\p{L}\p{N}]/u.test(c)).map((c) => c.codePointAt(0));
  const [bg, art, ink, noFooter, labelY = 24, noYear = false] = draw[kind]({ ...item, title, W, H, share, wide, photo: picture, seed: t.seed, chars: letters.length ? letters : [7], rnd: random(`${item.title}|${t.seed}`) });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${R(0, 0, W, H, bg)}${art}${labels(item, W, labelY, ink, share || noYear)}${share && !noFooter ? label('prasiddha.design', 24, H - 38, kind === 'poster' ? ink : 'accent') : ''}</svg>`;
}
