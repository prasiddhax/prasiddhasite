// Finds one live project or article for a link preview.
import { readFileSync } from 'node:fs';

const KINDS = {
  project: { table: 'projects', list: 'projects', select: 'title,category,year,intro,thumbnail', filter: '', toItem: (r) => ({ title: r.title, category: r.category, year: r.year, value: r.thumbnail, text: r.intro }) },
  archive: { table: 'posts', list: 'posts', select: 'title,category,description,cover_url,published_at', filter: '&published_at=lte.NOW', toItem: (r) => ({ title: r.title, category: r.category, year: '', value: r.cover_url, text: r.description }) },
};

export async function findItem(kind, slug, env = process.env) {
  const k = Object.hasOwn(KINDS, kind) && KINDS[kind];
  if (!k || !/^[a-z0-9-]{1,100}$/.test(slug ?? '')) return null;
  const url = (env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, ''), key = env.VITE_SUPABASE_ANON_KEY ?? '';
  let row;
  if (url && key) {
    const headers = { apikey: key };
    if (kind === 'project') {
      const off = await fetch(`${url}/rest/v1/site_settings?select=key&key=eq.works&value->>show=eq.false`, { headers, signal: AbortSignal.timeout(6000) });
      if (!off.ok) throw new Error(`Database answered ${off.status}`);
      if ((await off.json()).length) return null; // the whole portfolio is switched off
    }
    const res = await fetch(`${url}/rest/v1/${k.table}?select=${k.select}&slug=eq.${slug}&status=eq.published${k.filter.replace('NOW', new Date().toISOString())}&limit=1`, { headers, signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`Database answered ${res.status}`);
    [row] = await res.json();
  } else row = JSON.parse(readFileSync(new URL('../content/fallback.json', import.meta.url), 'utf8'))[k.list].find((r) => r.slug === slug);
  return row ? k.toItem(row) : null;
}
