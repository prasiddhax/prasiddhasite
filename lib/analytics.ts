// Tells api/visit.js which page was opened, for how long, and a few actions. Uses no cookies.
import { isHomePath } from './links';
import { isConnected } from './content';

/** Set in browsers that have opened the admin, so your own visits don't fill the numbers. */
export const OWN = 'skip-my-visits';
const own = () => { try { return localStorage.getItem(OWN) === '1'; } catch { return false; } };
const askedNotTo = () => navigator.doNotTrack === '1' || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
const counting = () => isConnected && !navigator.webdriver && !askedNotTo() && !own();

const send = (data: object, leaving = false) => {
  const body = JSON.stringify(data);
  try {
    if (leaving && navigator.sendBeacon?.('/api/visit', body)) return;
    fetch('/api/visit', { method: 'POST', body, keepalive: true }).catch(() => { /* counting must never bother a visitor */ });
  } catch { /* same */ }
};

let view: { id: string; path: string; seen: number; since: number | null; scroll: number } | null = null;

const measure = () => {
  if (!view) return;
  const page = document.documentElement;
  view.scroll = Math.max(view.scroll, Math.min(100, Math.round(((window.scrollY + window.innerHeight) / page.scrollHeight) * 100)));
};
/** Only counts time while the page is really on screen. */
const pause = () => {
  if (!view || view.since === null) return;
  view.seen += performance.now() - view.since;
  view.since = null;
  send({ t: 'leave', id: view.id, seconds: Math.round(view.seen / 1000), scroll: view.scroll }, true);
};

const landing = { referrer: document.referrer, search: new URLSearchParams(window.location.search) };
let landed = false;
const uuid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));

export const trackView = (pathname: string) => {
  const path = isHomePath(pathname) ? '/' : pathname.replace(/\/+$/, '');
  if (view?.path === path) return;
  pause();
  view = null;
  if (!counting()) return;
  view = { id: uuid(), path, seen: 0, since: document.visibilityState === 'visible' ? performance.now() : null, scroll: 0 };
  send({
    t: 'view', id: view.id, path, touch: navigator.maxTouchPoints,
    ...(!landed && { referrer: landing.referrer, utm_source: landing.search.get('utm_source') ?? '', utm_campaign: landing.search.get('utm_campaign') ?? '' }),
  });
  landed = true;
  setTimeout(measure, 500); // what is seen without scrolling
};

export const trackEvent = (name: string, detail = '') => { if (view && counting()) send({ t: 'event', name, detail, path: view.path }); };

window.addEventListener('scroll', measure, { passive: true });
window.addEventListener('pagehide', pause);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') pause();
  else if (view && view.since === null) view.since = performance.now();
});
document.addEventListener('click', (e) => {
  const link = (e.target as Element | null)?.closest?.('a');
  if (!link) return;
  if (link.protocol === 'mailto:') trackEvent('email_click');
  else if (link.pathname.endsWith('.pdf') && link.host === window.location.host) trackEvent('cv_download');
  else if (/^https?:$/.test(link.protocol) && link.host !== window.location.host) trackEvent('link_click', link.hostname.replace(/^www\./, ''));
}, { capture: true });
