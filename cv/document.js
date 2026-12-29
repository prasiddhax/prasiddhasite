// The CV design. Matches the Figma file "Prasiddha CV - auto PDF".
import { createElement as h } from 'react';
import { fileURLToPath } from 'node:url';
import { Document, Font, Line, Link, Page, Rect, StyleSheet, Svg, Text, View, renderToBuffer } from '@react-pdf/renderer';

const font = (file) => fileURLToPath(new URL(`./fonts/${file}`, import.meta.url));
Font.register({ family: 'Mono', fonts: [{ src: font('SpaceMono-Regular.ttf') }, { src: font('SpaceMono-Bold.ttf'), fontWeight: 700 }] });
Font.register({ family: 'Serif', src: font('PlayfairDisplay-Italic.ttf') });
Font.register({ family: 'Nepali', fonts: [{ src: font('NotoSansDevanagari-Regular.ttf') }, { src: font('NotoSansDevanagari-Bold.ttf'), fontWeight: 700 }] });
Font.registerHyphenationCallback((word) => [word]); // never split words with a dash

const C = { blue: '#0044CC', yellow: '#FFD700', ink: '#10182B', muted: '#4A5670', line: '#C9D6F2' };
const SITE = 'https://prasiddha.design';
const mono = ['Mono', 'Nepali'];
const serif = ['Serif', 'Nepali'];

const s = StyleSheet.create({
  page: { paddingTop: 66, paddingBottom: 58, paddingHorizontal: 40, fontFamily: mono, fontSize: 8.5, lineHeight: 1.55, color: C.ink },
  topBar: { position: 'absolute', top: 36, left: 40, right: 40, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 10, fontWeight: 700, letterSpacing: 2, color: C.blue, textTransform: 'uppercase' },
  label: { fontSize: 7.5, fontWeight: 700, letterSpacing: 1.5, lineHeight: 1.45, textTransform: 'uppercase' },
  heading: { fontFamily: serif, fontSize: 24, lineHeight: 1.15, color: C.blue, letterSpacing: -0.24 },
  foot: { position: 'absolute', bottom: 24, fontSize: 7.5, lineHeight: 1.4, color: C.muted },
  plain: { color: C.ink, textDecoration: 'none' },
});

/* ---------- small pieces ---------- */

const PETALS = [[8, 0, 8], [8, 16, 8], [0, 8, 8], [16, 8, 8], [4, 4, 4], [16, 4, 4], [4, 16, 4], [16, 16, 4]];
const LEAVES = [[6, 44], [2, 40], [14, 36], [18, 32]];
const flowerParts = (left, top, scale) => [
  [10, 24, 4, 36, '#008000'], ...LEAVES.map(([x, y]) => [x, y, 4, 4, '#006400']), ...PETALS.map(([x, y, w]) => [x, y, w, w, C.yellow]), [8, 8, 8, 8, '#5C3317'],
].map(([x, y, w, t, fill], i) => h(Rect, { key: `f${i}`, x: left + x * scale, y: top + y * scale, width: w * scale, height: t * scale, fill }));
const Flower = ({ width, style }) => h(Svg, { viewBox: '0 0 24 60', style: { width, height: width * 2.5, ...style } }, ...flowerParts(0, 0, 1));

/** The site's grid, fading out towards the bottom. */
const Grid = ({ height, children = [] }) => {
  const parts = [];
  for (let y = 0; y < height; y += 35) {
    const opacity = 0.85 * (1 - y / height);
    const line = { stroke: C.line, strokeWidth: 0.6, strokeOpacity: opacity };
    parts.push(h(Line, { key: `h${y}`, x1: 0, y1: y, x2: 596, y2: y, ...line }));
    for (let x = 0; x <= 595; x += 35) parts.push(h(Line, { key: `v${y}-${x}`, x1: x, y1: y, x2: x, y2: Math.min(y + 35, height), ...line }));
  }
  return h(Svg, { viewBox: `0 0 596 ${height}`, style: { position: 'absolute', top: 0, left: 0, width: 596, height } }, ...parts, ...children);
};

const Block = ({ title, items }) => (items.length ? h(View, { style: { marginBottom: 20 }, wrap: false },
  h(View, { style: { flexDirection: 'row', alignItems: 'center', marginBottom: 3 } },
    h(View, { style: { width: 6, height: 6, backgroundColor: C.yellow, marginRight: 6 } }),
    h(Text, { style: { ...s.label, color: C.blue } }, title)),
  ...items.map((item, i) => (item.url
    ? h(Link, { key: i, src: item.url, style: { ...s.plain, marginBottom: 3, fontSize: item.text.length > 32 ? 8.5 * 32 / item.text.length : 8.5 } }, item.text)
    : h(Text, { key: i, style: { marginBottom: 3 } }, item.text)))) : null);

/* ---------- turning site content into CV text ---------- */

const plainText = (t = '') => t.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*\s][^*]*)\*/g, '$1').replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').trim();
const lines = (t = '') => t.split('\n').map((x) => x.trim()).filter(Boolean);
const web = (u) => { const url = (u ?? '').trim(); return /^https?:\/\//i.test(url) ? url : ''; };
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const SHORT = new Set(['UI', 'UX', 'SEO', 'API', 'AWS', 'AI', 'IT', 'QA']);
/** The site writes skills in capitals; the CV uses normal case. Abbreviations stay as they are. */
const calm = (t) => (t !== t.toUpperCase() ? t : t.replace(/[A-Z]+/g, (w) => (SHORT.has(w) || !/[AEIOUY]/.test(w) ? w : w[0] + w.slice(1).toLowerCase())));

function contactItems({ cv, contact, socials, journey }) {
  const workplaces = new Set(journey.items.map((j) => host(web(j.link))).filter(Boolean));
  const profiles = socials.links.map((l) => web(l.url)).filter((u) => u && host(u) !== 'wa.me' && !workplaces.has(host(u))).slice(0, 4);
  return [
    cv.phone && { text: cv.phone, url: `tel:${cv.phone.replace(/[^+\d]/g, '')}` },
    contact.email && { text: contact.email, url: `mailto:${contact.email}` },
    ...profiles.map((u) => ({ text: u.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, ''), url: u })),
  ].filter(Boolean);
}

/* ---------- the page ---------- */

export function CvDocument({ settings, projects, date }) {
  const { hero, about, journey, works, footer, cv } = settings;
  const letters = hero.left.length + hero.right.length;
  const size = Math.min(104, (104 * 8) / Math.max(letters, 1));
  const shown = cv.showProjects ? projects.slice(0, 4) : [];
  const today = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kathmandu' }).format(date);
  const fullName = footer.name.replace(/\S+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
  const word = { fontFamily: serif, fontSize: size, lineHeight: 1.3, letterSpacing: -size * 0.05, color: C.blue };

  return h(Document, { title: `${fullName} - CV`, author: fullName, subject: 'Curriculum vitae', creator: 'prasiddha.design', producer: 'prasiddha.design', language: 'en' },
    h(Page, { size: 'A4', style: s.page },
      h(Grid, { height: 245 }),
      h(View, { fixed: true, style: { position: 'absolute', top: 0, left: 0, width: 596, height: 841 }, render: ({ pageNumber, totalPages }) => [
        pageNumber > 1 && h(Grid, { key: 'grid', height: 105, children: flowerParts(40, 68, 14 / 24) }),
        totalPages > 1 && h(Text, { key: 'number', style: { position: 'absolute', top: 807, left: 495, width: 60, textAlign: 'right', fontSize: 7.5, color: C.muted } }, `${pageNumber} / ${totalPages}`),
      ].filter(Boolean) }),
      h(View, { fixed: true, style: s.topBar },
        h(Text, { style: s.name }, footer.name),
        h(Link, { src: SITE, style: { ...s.label, color: C.blue, textDecoration: 'none' } }, 'prasiddha.design')),
      h(View, { fixed: true, style: { position: 'absolute', left: 40, right: 40, bottom: 43, height: 0.75, backgroundColor: C.line } }),
      h(Text, { fixed: true, style: { ...s.foot, left: 40 } }, `Made automatically from prasiddha.design · ${today}`),

      h(View, { style: { height: 166, alignItems: 'center' } },
        h(View, { style: { marginTop: 15 } },
          h(Text, { style: { ...s.label, marginLeft: 8 } }, cv.jobTitle || hero.topLabel),
          h(View, { style: { flexDirection: 'row', alignItems: 'flex-end', marginTop: -19 * (size / 104), marginBottom: -9 * (size / 104) } },
            h(Text, { style: word }, hero.left),
            h(Flower, { width: size * 0.235, style: { marginLeft: size * 0.12, marginRight: size * 0.03, marginBottom: size * 0.3 } }),
            h(Text, { style: word }, hero.right)),
          h(Text, { style: { ...s.label, alignSelf: 'flex-end', marginRight: 4 } }, hero.bottomLabel))),

      h(View, { style: { flexDirection: 'row' } },
        h(View, { style: { width: 177, paddingRight: 8, paddingTop: 4 } },
          h(Block, { title: 'Contact', items: contactItems(settings) }),
          ...about.columns.map((c, i) => h(Block, { key: i, title: c.title, items: lines(c.items).map((t) => ({ text: calm(t) })) })),
          h(Block, { title: 'Languages', items: lines(cv.languages).map((text) => ({ text })) })),

        h(View, { style: { flex: 1 } },
          h(View, { wrap: false, style: { marginBottom: 16 } },
            h(Text, { style: s.heading }, about.heading),
            ...plainText(about.body).split(/\n\s*\n/).map((p, i) => h(Text, { key: i, style: { marginTop: 8 } }, p))),

          h(View, { style: { marginBottom: 14 } },
            h(Text, { style: { ...s.heading, marginBottom: 8 }, minPresenceAhead: 70 }, journey.heading),
            ...journey.items.map((j, i) => h(View, { key: i, wrap: false, style: { flexDirection: 'row' } },
              h(View, { style: { width: 18, position: 'relative' } },
                h(View, { style: { position: 'absolute', left: 3, top: 3, bottom: i === journey.items.length - 1 ? 11 : -3, width: 1, backgroundColor: '#A6BFEE' } }),
                h(View, { style: { position: 'absolute', left: 0, top: 2, width: 7, height: 7, backgroundColor: C.yellow, borderWidth: 1, borderColor: C.blue } })),
              h(View, { style: { flex: 1, paddingBottom: 11 } },
                h(Text, { style: { ...s.label, color: C.blue } }, j.year),
                web(j.link)
                  ? h(Link, { src: web(j.link), style: { ...s.plain, fontSize: 10.5, fontWeight: 700, lineHeight: 1.4 } }, j.title)
                  : h(Text, { style: { fontSize: 10.5, fontWeight: 700, lineHeight: 1.4 } }, j.title),
                h(Text, { style: { color: C.muted } }, plainText(j.description)))))),

          shown.length ? h(View, { wrap: false },
            h(Text, { style: { ...s.heading, marginBottom: 2 } }, works.heading),
            ...shown.map((p) => h(View, { key: p.slug, style: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 0.75, borderBottomColor: C.line, paddingVertical: 5 } },
              h(Link, { src: `${SITE}/project/${p.slug}`, style: { ...s.plain, fontFamily: serif, fontSize: 14, lineHeight: 1.2, flex: 1, paddingRight: 8 } }, p.title),
              h(Text, { style: { ...s.label, color: C.muted, maxWidth: 170, textAlign: 'right' } }, [p.category, p.year].filter(Boolean).join(' / '))))) : null))));
}

export const renderCv = (content, date = new Date()) => renderToBuffer(h(CvDocument, { ...content, date }));
