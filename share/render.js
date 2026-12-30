// Turns a thumbnail into a PNG or JPG for link previews. Always uses the signature (blue) theme.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { create } from 'fontkit';
import { Resvg } from '@resvg/resvg-js';
import { drawThumb, pictureOf } from '../lib/thumb.js';

export const COLOURS = {
  page: '#0044CC', tile: '#0A37A3', accent: '#FDE047', onbutton: '#1E3A8A', 'th-ink': '#FFFFFF', 'th-lift': '#1F5BD3', 'th-white': '#FFFFFF', 'th-stem': '#22A045',
  'ui-page': '#0044CC', 'ui-screen': '#FFFFFF', 'ui-soft': '#D3E0FA', 'ui-bold': '#0044CC',
};
const fontFiles = ['PlayfairDisplay-Italic.ttf', 'SpaceMono-Bold.ttf', 'NotoSansDevanagari-Regular.ttf', 'NotoSansDevanagari-Bold.ttf'].map((f) => fileURLToPath(new URL(`../cv/fonts/${f}`, import.meta.url)));

/** The picture maker pulls Nepali letters apart, so Nepali text is turned into shapes first. */
const nepali = {};
const shapeNepali = (svg) => svg.replace(/<text x="([\d.-]+)" y="([\d.-]+)" style="fill:(#\w+);font-family:'Noto Sans Devanagari'([^"]*?)font-size:([\d.]+)px[^"]*">([^<]*)<\/text>/g, (_, x, y, fill, style, size, text) => {
  const file = fontFiles[style.includes('font-weight:700') ? 3 : 2];
  const font = (nepali[file] ??= create(readFileSync(file)));
  const run = font.layout(text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&'));
  let at = 0;
  const shapes = run.glyphs.map((g, i) => {
    const p = run.positions[i], d = g.path.toSVG();
    const out = d ? `<path transform="translate(${at + p.xOffset} ${p.yOffset})" d="${d}"/>` : '';
    at += p.xAdvance;
    return out;
  }).join('');
  const k = size / font.unitsPerEm;
  return `<g transform="translate(${x} ${y}) scale(${k} ${-k})" fill="${fill}">${shapes}</g>`;
});

/** Downloads the photo and makes it a small JPG, because the drawing can only hold JPG and PNG. */
async function loadPhoto(url) {
  if (!/^https:\/\//.test(url)) return '';
  try {
    const { default: sharp } = await import('sharp');
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok || Number(res.headers.get('content-length')) > 20e6) throw new Error(`Photo answered ${res.status}`);
    const jpg = await sharp(Buffer.from(await res.arrayBuffer())).rotate().resize(1200, 1200, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 85 }).toBuffer();
    return `data:image/jpeg;base64,${jpg.toString('base64')}`;
  } catch (err) { console.error('Share picture: drawn without its photo.', err); return ''; }
}

export async function renderShare(item, { share = true, width = 1200 } = {}) {
  const picture = pictureOf(item.value);
  const photo = picture ? await loadPhoto(picture) : undefined;
  const svg = shapeNepali(drawThumb(item, { share, photo })
    .replace(/rgb\(var\(--([\w-]+)\)\)/g, (_, name) => COLOURS[name]).replaceAll('var(--grid)', 'rgba(255,255,255,.08)')
    .replace(/width="100%" height="100%"/, share ? 'width="1200" height="630"' : 'width="400" height="500"'));
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Playfair Display' } }).render().asPng();
  return { png, complete: photo !== '' };
}
