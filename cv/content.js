// Gets the same content the website shows: from the database, or the built-in copy if it can't be reached.
import { readFileSync } from 'node:fs';

const builtIn = () => JSON.parse(readFileSync(new URL('../content/fallback.json', import.meta.url), 'utf8'));

export async function getContent(env = process.env) {
  const content = builtIn();
  const url = (env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const key = env.VITE_SUPABASE_ANON_KEY ?? '';
  if (!url || !key) return { ...content, live: true };
  try {
    const get = async (path) => {
      const res = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key }, signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(`Database answered ${res.status}`);
      return res.json();
    };
    const [rows, projects] = await Promise.all([
      get('site_settings?select=key,value'),
      get('projects?select=slug,title,category,year&status=eq.published&order=sort_order,created_at'),
    ]);
    for (const { key: name, value } of rows) {
      if (name in content.settings) content.settings[name] = { ...content.settings[name], ...value };
    }
    return { settings: content.settings, projects: content.settings.works.show ? projects : [], live: true };
  } catch (err) {
    console.error('CV: using built-in content.', err);
    return { ...content, live: false };
  }
}
