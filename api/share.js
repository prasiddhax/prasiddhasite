// What WhatsApp, Facebook, LinkedIn and others see when somebody shares a project or an article.
//   /share/project/<name>   the picture
//   /project/<name>         a tiny page with the title, text and picture. Only link-preview robots get it (see vercel.json); people get the website.
import { createHash } from 'node:crypto';
import { findItem } from '../share/item.js';
import { renderShare } from '../share/render.js';

const esc = (s) => String(s ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
const SITE = 'https://prasiddha.design';

export default async function handler(req, res) {
  const { kind, slug, page } = req.query ?? {};
  const send = (status, type, body, cache) => {
    res.statusCode = status;
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', cache);
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return send(405, 'text/plain', '', 'no-store'); }
  try {
    const item = await findItem(kind, slug);
    if (!item) return send(404, 'text/html; charset=utf-8', '<!DOCTYPE html><title>Not found — Prasiddha</title>', 'public, max-age=0, s-maxage=60');
    if (page) {
      // The number changes when the thumbnail changes, so apps fetch the new picture.
      const v = createHash('sha256').update(JSON.stringify([item.title, item.category, item.value])).digest('hex').slice(0, 8);
      const url = `${SITE}/${kind}/${slug}`, image = `${SITE}/share/${kind}/${slug}?v=${v}`;
      const text = String(item.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
      const meta = { 'og:type': 'article', 'og:site_name': 'Prasiddha', 'og:title': item.title, 'og:description': text, 'og:url': url, 'og:image': image, 'og:image:type': 'image/png', 'og:image:width': 1200, 'og:image:height': 630, 'og:image:alt': item.title };
      return send(200, 'text/html; charset=utf-8', `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>${esc(item.title)} — Prasiddha</title><meta name="description" content="${esc(text)}"><link rel="canonical" href="${url}">${Object.entries(meta).map(([k, c]) => `<meta property="${k}" content="${esc(c)}">`).join('')}<meta name="twitter:card" content="summary_large_image"></head><body><h1>${esc(item.title)}</h1><p>${esc(text)}</p></body></html>`, 'public, max-age=0, s-maxage=60');
    }
    const { png, complete } = await renderShare(item);
    send(200, 'image/png', png, complete ? 'public, max-age=3600, s-maxage=3600' : 'no-store');
  } catch (err) {
    console.error('Share preview failed', err);
    send(500, 'text/plain', 'The preview could not be made.', 'no-store');
  }
}
