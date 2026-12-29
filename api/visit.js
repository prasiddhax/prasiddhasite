// Counts a visit. No cookies: the IP address and browser are scrambled here, scrambled again in the database
// with a secret that changes every day, and never saved.
import { createHash } from 'node:crypto';

const BOT = /bot|crawl|spider|slurp|preview|fetch|scan|monitor|lighthouse|headless|curl|wget|python|axios|node|java\/|okhttp|facebookexternalhit|whatsapp\/|telegram|skype|discord|slack|embed|archive/i;

const readBody = async (req) => {
  if (req.body !== undefined && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  let raw = req.body !== undefined ? String(req.body) : '';
  if (req.body === undefined) for await (const chunk of req) { raw += chunk; if (raw.length > 5000) throw new Error('too big'); }
  return JSON.parse(raw);
};

const first = (ua, list) => list.find(([test]) => test.test(ua))?.[1] ?? 'Other';
const browserOf = (ua) => first(ua, [[/Instagram/, 'Instagram app'], [/FBAN|FBAV/, 'Facebook app'], [/TikTok|musical_ly|Bytedance/i, 'TikTok app'], [/LinkedInApp/, 'LinkedIn app'], [/EdgA?\/|EdgiOS/, 'Edge'], [/OPR\/|OPiOS|Opera/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/UCBrowser/, 'UC Browser'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']]);
const osOf = (ua) => first(ua, [[/iPhone|iPad|iPod/, 'iOS'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/CrOS/, 'ChromeOS'], [/Mac OS X|Macintosh/, 'macOS'], [/Linux/, 'Linux']]);
const APPS = { 'Instagram app': 'instagram.com', 'Facebook app': 'facebook.com', 'TikTok app': 'tiktok.com', 'LinkedIn app': 'linkedin.com' };

const hostOf = (url, own) => {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^(www|m|l|lm|mobile|out|amp|web)\./, '');
    return host === own.split(':')[0].replace(/^www\./, '') ? '' : { 't.co': 'x.com', 'twitter.com': 'x.com', 'lnkd.in': 'linkedin.com', 'youtu.be': 'youtube.com', 'com.google.android.gm': 'mail.google.com' }[host] ?? host;
  } catch { return ''; }
};
// "instagram" in a campaign link and a click from instagram.com are the same place.
const ALIAS = { instagram: 'instagram.com', ig: 'instagram.com', facebook: 'facebook.com', fb: 'facebook.com', linkedin: 'linkedin.com', tiktok: 'tiktok.com', twitter: 'x.com', x: 'x.com', youtube: 'youtube.com', whatsapp: 'whatsapp.com', 'wa.me': 'whatsapp.com', google: 'google.com', behance: 'behance.net' };
const text = (v, max = 100) => String(v ?? '').slice(0, max);
const sourceOf = (v) => { const s = text(v).trim().toLowerCase(); return ALIAS[s] ?? s; };
const decoded = (v) => { try { return decodeURIComponent(v ?? ''); } catch { return ''; } };

export default async function handler(req, res) {
  const done = (status = 204) => { res.statusCode = status; res.setHeader('Cache-Control', 'no-store'); res.end(); };
  if (req.method !== 'POST') return done(405);
  const h = req.headers;
  const host = String(h['x-forwarded-host'] ?? h.host ?? '');
  try { if (new URL(h.origin).host !== host) return done(403); } catch { return done(403); }
  const ua = String(h['user-agent'] ?? '');
  if (!ua || BOT.test(ua) || h.dnt === '1' || h['sec-gpc'] === '1') return done();

  let b;
  try { b = await readBody(req); } catch { return done(400); }
  const url = (process.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const key = process.env.VITE_SUPABASE_ANON_KEY ?? '';
  if (!url || !key || !b) return done();

  const ip = String(h['x-real-ip'] ?? h['x-forwarded-for'] ?? req.socket?.remoteAddress ?? '').split(',')[0].trim();
  const browser = browserOf(ua);
  const tablet = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) || (/Macintosh/.test(ua) && Number(b.touch) > 1);
  const p = {
    t: text(b.t, 10), id: b.id ? text(b.id, 40) : null,
    key: createHash('sha256').update(`${ip}|${ua}|${key}`).digest('hex'),
    path: text(b.path, 200), seconds: text(Math.round(Number(b.seconds) || 0), 6), scroll: text(Math.round(Number(b.scroll) || 0), 3),
    name: text(b.name, 30), detail: text(b.detail, 200),
    ...(b.t === 'view' && {
      source: sourceOf(b.utm_source) || hostOf(b.referrer, host) || APPS[browser] || '',
      campaign: text(b.utm_campaign),
      country: /^[A-Z]{2}$/.test(h['x-vercel-ip-country'] ?? '') ? h['x-vercel-ip-country'] : '', city: text(decoded(h['x-vercel-ip-city']), 80),
      device: tablet ? 'Tablet' : /Mobi|iPhone|Android/.test(ua) ? 'Phone' : 'Computer',
      browser, os: tablet && /Macintosh/.test(ua) ? 'iOS' : osOf(ua),
      language: text(String(h['accept-language'] ?? '').split(/[,;-]/)[0], 10).toLowerCase(),
    }),
  };
  try {
    const r = await fetch(`${url}/rest/v1/rpc/track`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p }), signal: AbortSignal.timeout(5000) });
    if (!r.ok) console.error('Visit not counted.', r.status, (await r.text()).slice(0, 200));
  } catch (err) { console.error('Visit not counted.', err.message); }
  done();
}
