import React, { createContext, useContext, useEffect, useState } from 'react';
import { Post, Project, Settings } from '../types';
import fallbackJson from '../content/fallback.json';

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
export const isConnected = Boolean(SUPABASE_URL && SUPABASE_KEY);

export interface SiteContent {
  settings: Settings;
  projects: Project[];
  posts: Post[];
}

/** The content the site shipped with. Shown if the database can't be reached. */
export const fallback = fallbackJson as unknown as SiteContent;

export async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message ?? 'Something went wrong');
  }
  return res.status === 204 ? null : res.json();
}

export const mergeSettings = (rows: { key: string; value: unknown }[]): Settings => {
  const out = structuredClone(fallback.settings) as any;
  for (const { key, value } of rows) if (key in out) out[key] = { ...out[key], ...(value as object) };
  return out;
};

const CACHE = 'prasiddha-content-v2';
const readCache = (): SiteContent | null => {
  try { return JSON.parse(localStorage.getItem(CACHE) ?? 'null'); } catch { return null; }
};

/** The big name and festival, available before the rest of the content has loaded. */
export const firstSettings = () => (readCache() ?? fallback).settings;

async function load(signal: AbortSignal): Promise<SiteContent> {
  const now = new Date().toISOString();
  const [settings, projects, posts] = await Promise.all([
    api('site_settings?select=key,value', { signal }),
    api('projects?select=slug,title,category,year,intro,role,tech,thumbnail,flower_type,offset_top,sort_order,content&status=eq.published&order=sort_order,created_at', { signal }),
    api(`posts?select=slug,title,description,category,author_name,cover_url,published_at,blocks&status=eq.published&published_at=lte.${now}&order=published_at.desc`, { signal }),
  ]);
  const merged = mergeSettings(settings);
  // With the portfolio switched off there are no projects, and every page hides its portfolio parts.
  return { settings: merged, projects: merged.works.show ? projects : [], posts };
}

const Ctx = createContext<SiteContent>(fallback);
export const useContent = () => useContext(Ctx);

export const ContentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [content, setContent] = useState<SiteContent | null>(() => (isConnected ? readCache() : fallback));

  useEffect(() => {
    if (!isConnected) return;
    const ctl = new AbortController();
    let done = false;
    const timer = setTimeout(() => ctl.abort(), 6000);
    load(ctl.signal)
      .then((c) => {
        if (done) return;
        setContent(c);
        try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch { /* storage full or blocked */ }
      })
      .catch(() => { if (!done) setContent((c) => c ?? fallback); })
      .finally(() => clearTimeout(timer));
    return () => { done = true; clearTimeout(timer); ctl.abort(); };
  }, []);

  if (!content) return <div className="min-h-screen" role="status" aria-label="Loading" />;
  return <Ctx.Provider value={content}>{children}</Ctx.Provider>;
};

export const formatDate = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Asia/Kathmandu' }).format(new Date(iso)).toUpperCase() : '';

export const yearOf = (iso: string | null) => (iso ? new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: 'Asia/Kathmandu' }).format(new Date(iso)) : '');

export const usePageTitle = (title?: string) => {
  const { settings } = useContent();
  useEffect(() => { document.title = title ? `${title} — Prasiddha` : settings.seo.title; }, [title, settings.seo.title]);
};
