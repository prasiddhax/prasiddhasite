import React, { useCallback, useEffect, useRef, useState } from 'react';
import { OWN } from '../lib/analytics';
import { addDays, festivalOf, today } from '../lib/festivals';
import setupSql from '../supabase/003_analytics.sql?raw';
import { db, run } from './client';
import { Check, Empty, Loading, PageHead, useToast } from './ui';
import { Metric, Point, VisitChart, label } from './VisitChart';

interface Row { name: string; visitors: number; views: number; seconds?: number; scroll?: number; country?: string }
interface Totals { visitors: number; views: number; visits: number; seconds: number; engaged: number }
interface Report {
  unit: string; totals: Totals; before: Totals; series: Point[]; seriesBefore: Point[]; since: string | null; live: number;
  pages: Row[]; entries: Row[]; source: Row[]; campaign: Row[]; country: Row[]; city: Row[]; device: Row[]; browser: Row[]; os: Row[]; language: Row[];
  hours: { day: number; hour: number; views: number }[]; events: { name: string; detail: string; times: number; visitors: number }[];
}
type Filter = Partial<Record<'path' | 'source' | 'campaign' | 'country' | 'city' | 'device' | 'browser' | 'os' | 'language', string>>;

const FILTER_NAMES: Record<string, string> = { path: 'Page', source: 'Source', campaign: 'Campaign', country: 'Country', city: 'City', device: 'Device', browser: 'Browser', os: 'System', language: 'Language' };
const PRESETS: [string, string, number][] = [['1', 'Today', 1], ['7', '7 days', 7], ['30', '30 days', 30], ['90', '90 days', 90], ['365', '12 months', 365]];
const ACTIONS: Record<string, string> = { contact: 'Sent you a message', cv_download: 'Downloaded your CV', email_click: 'Pressed your email address', newsletter: 'Joined the newsletter', link_click: 'Opened a link', piece_touch: 'Touched the piece in your name', theme: 'Changed the colour theme' };
const SITES: Record<string, string> = { 'instagram.com': 'Instagram', 'facebook.com': 'Facebook', 'linkedin.com': 'LinkedIn', 'tiktok.com': 'TikTok', 'x.com': 'X (Twitter)', 'youtube.com': 'YouTube', 'google.com': 'Google', 'bing.com': 'Bing', 'duckduckgo.com': 'DuckDuckGo', 'chatgpt.com': 'ChatGPT', 'claude.ai': 'Claude', 'behance.net': 'Behance', 'dribbble.com': 'Dribbble', 'github.com': 'GitHub', 'whatsapp.com': 'WhatsApp', 'wa.me': 'WhatsApp', 'mail.google.com': 'Gmail', 'griffitystudios.com': 'Griffity Studios' };

const names = (type: 'region' | 'language') => { const n = new Intl.DisplayNames(['en'], { type }); return (c: string) => { try { return n.of(c) ?? c; } catch { return c; } }; };
const region = names('region'), tongue = names('language');
const time = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`);
const num = (n: number) => n.toLocaleString('en');
const nice = (kind: string, name: string, titles: Record<string, string>) => {
  if (kind === 'path') return titles[name] ?? name;
  if (kind === 'source') return name ? SITES[name] ?? name : 'Typed in or unknown';
  if (!name) return 'Unknown';
  if (kind === 'country') return region(name);
  if (kind === 'language') return tongue(name);
  return name;
};

/** One card with a list of names and bars. Pressing a name filters the whole page by it. */
const List: React.FC<{ tabs: [title: string, kind: keyof Filter, rows: Row[], extra?: (r: Row) => string][]; titles: Record<string, string>; onPick: (kind: keyof Filter, name: string) => void }> = ({ tabs, titles, onPick }) => {
  const [tab, setTab] = useState(0);
  const [all, setAll] = useState(false);
  const [title, kind, rows, extra] = tabs[tab];
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  return (
    <section className="a-card p-4 md:p-5 min-w-0" aria-label={title}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex gap-4 overflow-x-auto no-scrollbar" role="group">
          {tabs.map(([t], i) => tabs.length > 1
            ? <button key={t} type="button" aria-pressed={i === tab} onClick={() => { setTab(i); setAll(false); }} className={`min-h-[44px] text-sm whitespace-nowrap border-b-2 ${i === tab ? 'font-semibold border-[#0044CC]' : 'text-neutral-600 border-transparent hover:text-neutral-900'}`}>{t}</button>
            : <h2 key={t} className="min-h-[44px] flex items-center text-sm font-semibold">{t}</h2>)}
        </div>
        <span className="text-xs text-neutral-600 shrink-0">Visitors</span>
      </div>
      {!rows.length ? <p className="text-sm text-neutral-600 py-4">Nothing here yet.</p> : (
        <ul className="space-y-1">
          {(all ? rows : rows.slice(0, 8)).map((r) => (
            <li key={r.name}>
              <button type="button" onClick={() => onPick(kind, r.name)} title="Show only this" className="group w-full min-h-[44px] md:min-h-[36px] relative flex items-center justify-between gap-3 text-left text-sm px-2.5">
                <span className="absolute inset-y-0.5 left-0 rounded-r bg-[#0044CC]/10 group-hover:bg-[#0044CC]/20" style={{ width: `${Math.max(1, (r.visitors / max) * 100)}%` }} aria-hidden />
                <span className="relative min-w-0 truncate group-hover:underline">{nice(kind, r.name, titles)}{r.country && <span className="text-neutral-600">, {region(r.country)}</span>}</span>
                <span className="relative shrink-0 tabular-nums">{extra && <span className="hidden sm:inline text-xs text-neutral-600 mr-3">{extra(r)}</span>}<b className="font-semibold">{num(r.visitors)}</b></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 8 && <button type="button" className="text-sm text-[#0044CC] hover:underline min-h-[44px]" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>}
    </section>
  );
};

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const Hours: React.FC<{ hours: Report['hours'] }> = ({ hours }) => {
  const [on, setOn] = useState<{ day: number; hour: number; views: number }>();
  const max = Math.max(1, ...hours.map((h) => h.views));
  const get = (day: number, hour: number) => hours.find((h) => h.day === day && h.hour === hour)?.views ?? 0;
  const clock = (h: number) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
  const best = [...hours].sort((a, b) => b.views - a.views)[0];
  const shown = on ?? best;
  return (
    <section className="a-card p-4 md:p-5 min-w-0" aria-label="Busy hours">
      <h2 className="text-sm font-semibold min-h-[44px] flex items-center">Busy hours, Nepal time</h2>
      <p className="text-sm text-neutral-600 mb-3" role="status">{shown ? <>{on ? '' : 'Busiest: '}<b className="text-neutral-900 font-semibold">{DAYS[shown.day - 1]} {clock(shown.hour)}</b>, {num(shown.views)} page {shown.views === 1 ? 'view' : 'views'}</> : 'Nothing here yet.'}</p>
      <div className="grid grid-cols-[2rem_repeat(24,minmax(0,1fr))] gap-[2px] text-xs text-neutral-600 items-center" onPointerLeave={() => setOn(undefined)}>
        {DAYS.map((d, i) => (
          <React.Fragment key={d}>
            <span>{d}</span>
            {Array.from({ length: 24 }, (_, h) => {
              const views = get(i + 1, h);
              return <span key={h} className="h-6 rounded-[2px] hover:ring-2 ring-neutral-900" onPointerEnter={() => setOn({ day: i + 1, hour: h, views })} onPointerDown={() => setOn({ day: i + 1, hour: h, views })}
                style={{ background: views ? `rgb(0 68 204 / ${0.15 + 0.85 * (views / max)})` : '#F0F0EE' }} />;
            })}
          </React.Fragment>
        ))}
        <span />{[0, 6, 12, 18].map((h) => <span key={h} className="col-span-6 whitespace-nowrap">{clock(h)}</span>)}
      </div>
      <details className="mt-3 text-sm"><summary className="cursor-pointer text-[#0044CC] min-h-[36px] py-2">Show as a list</summary>
        <ul className="mt-1 max-h-56 overflow-y-auto divide-y divide-neutral-200">{[...hours].sort((a, b) => b.views - a.views).map((h) => <li key={`${h.day}-${h.hour}`} className="flex justify-between py-1.5"><span>{DAYS[h.day - 1]} {clock(h.hour)}</span><span className="tabular-nums">{num(h.views)}</span></li>)}</ul></details>
    </section>
  );
};

const Actions: React.FC<{ report: Report }> = ({ report }) => {
  const groups = Object.keys(ACTIONS).map((name) => ({ name, rows: report.events.filter((e) => e.name === name) })).filter((g) => g.rows.length)
    .map((g) => ({ ...g, times: g.rows.reduce((n, r) => n + r.times, 0) }));
  const detail = (name: string, d: string) => (name === 'piece_touch' ? (d === 'flower' ? 'Flower' : festivalOf(d)?.name ?? d) : name === 'link_click' ? SITES[d] ?? d : d[0]?.toUpperCase() + d.slice(1));
  return (
    <section className="a-card p-4 md:p-5 min-w-0" aria-label="What visitors did">
      <div className="flex justify-between items-center min-h-[44px] mb-3"><h2 className="text-sm font-semibold">What visitors did</h2><span className="text-xs text-neutral-600">Times</span></div>
      {!groups.length ? <p className="text-sm text-neutral-600 py-4">Nothing here yet. Messages, CV downloads and links people press will show here.</p> : (
        <ul className="divide-y divide-neutral-200">
          {groups.map((g) => (
            <li key={g.name} className="py-2.5 text-sm">
              <div className="flex justify-between gap-3"><span>{ACTIONS[g.name]}</span><b className="font-semibold tabular-nums">{num(g.times)}</b></div>
              {g.rows.some((r) => r.detail) && <p className="text-xs text-neutral-600 mt-1">{g.rows.slice(0, 6).map((r) => `${detail(g.name, r.detail)} ${num(r.times)}`).join(' · ')}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const Setup: React.FC<{ retry: () => void }> = ({ retry }) => {
  const toast = useToast();
  return (
    <div className="a-card p-5 md:p-6 max-w-2xl">
      <h2 className="text-lg font-semibold mb-3">One step to turn it on</h2>
      <ol className="list-decimal pl-5 space-y-2 text-sm mb-5">
        <li>Press <b>Copy the setup code</b>.</li>
        <li>Open Supabase, then <b>SQL Editor</b>, then a new query.</li>
        <li>Paste, press <b>Run</b>, and wait for “Analytics is ready”.</li>
        <li>Come back here and press <b>Check again</b>.</li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="a-btn a-primary" onClick={() => navigator.clipboard.writeText(setupSql).then(() => toast('Copied. Now paste it in Supabase.'), () => toast('Could not copy. Open “See the code” and copy it by hand.', true))}>Copy the setup code</button>
        <a className="a-btn" href="https://supabase.com/dashboard/project/_/sql/new" target="_blank" rel="noopener noreferrer">Open Supabase ↗</a>
        <button type="button" className="a-btn" onClick={retry}>Check again</button>
      </div>
      <details className="mt-4 text-sm"><summary className="cursor-pointer text-[#0044CC] py-2">See the code</summary><textarea readOnly aria-label="Setup code" className="a-input font-mono text-xs h-64" value={setupSql} onFocus={(e) => e.target.select()} /></details>
    </div>
  );
};

const nepalNow = () => new Date(Date.now() + 5.75 * 3600e3).toISOString().slice(0, 16);
const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((c) => { const s = String(c); return `"${(/^[=+\-@\t]/.test(s) && typeof c === 'string' ? `'${s}` : s).replace(/"/g, '""')}"`; }).join(',')).join('\r\n');

export const Analytics: React.FC = () => {
  const toast = useToast();
  const [range, setRange] = useState('30');
  const [custom, setCustom] = useState<[string, string]>([addDays(today(), -29), today()]);
  const [filter, setFilter] = useState<Filter>({});
  const [metric, setMetric] = useState<Metric>('visitors');
  const [table, setTable] = useState(false);
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [titles, setTitles] = useState<Record<string, string>>({ '/': 'Homepage', '/archive': 'Archive', '/privacypolicy': 'Privacy policy' });
  const [skipping, setSkipping] = useState(() => { try { return localStorage.getItem(OWN) !== '0'; } catch { return false; } });
  const latest = useRef(0);

  const preset = PRESETS.find((p) => p[0] === range);
  const [from, to] = preset ? [addDays(today(), 1 - preset[2]), today()] : custom;
  const valid = !!from && !!to && from <= to;

  const load = useCallback(async () => {
    if (!valid) return;
    const n = ++latest.current;
    setBusy(true);
    try {
      const r = await run(db.rpc('analytics', { p_from: from, p_to: to, p_filter: filter }) as any) as Report;
      if (n === latest.current) { setReport(r); setError(''); }
    } catch (e) { if (n === latest.current) setError((e as Error).message); }
    if (n === latest.current) setBusy(false);
  }, [from, to, filter, valid]);

  useEffect(() => { load(); const timer = setInterval(() => document.visibilityState === 'visible' && load(), 60000); return () => clearInterval(timer); }, [load]);
  useEffect(() => {
    Promise.all([run(db.from('projects').select('slug,title')), run(db.from('posts').select('slug,title'))]).then(([a, b]) => setTitles((t) => ({
      ...t, ...Object.fromEntries((a as any[]).map((p) => [`/project/${p.slug}`, p.title])), ...Object.fromEntries((b as any[]).map((p) => [`/archive/${p.slug}`, p.title])),
    }))).catch(() => { /* addresses show instead of titles */ });
  }, []);

  if (/find the function/i.test(error)) return <><PageHead title="Analytics" note="See who visits, where they come from and what they look at." /><Setup retry={load} /></>;
  if (!report) return <Loading error={error} />;

  const { totals: n, before: b } = report;
  const days = (Date.parse(to) - Date.parse(from)) / 864e5 + 1;
  const comparable = !!report.since && new Date(Date.parse(report.since) + 5.75 * 3600e3).toISOString().slice(0, 10) <= addDays(from, -days); // counting had already started
  const tiles: [string, string, number, number, Metric?][] = [
    ['Visitors', num(n.visitors), n.visitors, b.visitors, 'visitors'], ['Page views', num(n.views), n.views, b.views, 'views'],
    ['Visits', num(n.visits), n.visits, b.visits], ['Average visit', time(n.seconds), n.seconds, b.seconds], ['Stayed to look', `${n.engaged}%`, n.engaged, b.engaged],
  ];
  const pick = (kind: keyof Filter, name: string) => { setFilter({ ...filter, [kind]: name }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const download = () => {
    const lists: [string, keyof Filter, Row[]][] = [['Pages', 'path', report.pages], ['First pages', 'path', report.entries], ['Sources', 'source', report.source], ['Campaigns', 'campaign', report.campaign], ['Countries', 'country', report.country], ['Cities', 'city', report.city], ['Devices', 'device', report.device], ['Browsers', 'browser', report.browser], ['Systems', 'os', report.os], ['Languages', 'language', report.language]];
    const text = csv([['Section', 'Name', 'Visitors', 'Page views'], ...report.series.map((p) => ['Over time', p.t.replace('T', ' '), p.visitors, p.views]), ...lists.flatMap(([s, k, rows]) => rows.map((r) => [s, nice(k, r.name, titles), r.visitors, r.views])), ...report.events.map((e) => ['Actions', [ACTIONS[e.name] ?? e.name, e.detail].filter(Boolean).join(': '), e.visitors, e.times])]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: 'text/csv' })); a.download = `prasiddha-analytics-${from}-to-${to}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <>
      <PageHead title="Analytics" note="See who visits, where they come from and what they look at.">
        <span className="a-btn pointer-events-none"><span className={`w-2.5 h-2.5 rounded-full ${report.live ? 'bg-green-600' : 'bg-neutral-400'}`} aria-hidden />{report.live} in the last 5 minutes</span>
        <button type="button" className="a-btn" onClick={download}>Download CSV</button>
      </PageHead>

      <div className="flex flex-wrap items-center gap-2 mb-3" role="group" aria-label="Dates">
        {[...PRESETS, ['custom', 'Choose dates', 0] as [string, string, number]].map(([id, text]) => <button key={id} type="button" aria-pressed={range === id} onClick={() => setRange(id)} className={`a-btn ${range === id ? 'a-primary' : ''}`}>{text}</button>)}
      </div>
      {range === 'custom' && (
        <div className="flex flex-wrap items-end gap-3 mb-3">
          {(['From', 'To'] as const).map((t, i) => <label key={t}><span className="a-label">{t}</span><input type="date" className="a-input" max={today()} value={custom[i]} onChange={(e) => setCustom(i ? [custom[0], e.target.value] : [e.target.value, custom[1]])} /></label>)}
          {!valid && <p role="alert" className="text-sm text-red-700 pb-2">Choose a first day that comes before the last day.</p>}
        </div>
      )}
      {Object.keys(filter).length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-3 text-sm"><span>Showing only</span>
          {Object.entries(filter).map(([k, v]) => <button key={k} type="button" className="a-btn border-[#0044CC]" aria-label={`Remove ${FILTER_NAMES[k]} filter`} onClick={() => setFilter(Object.fromEntries(Object.entries(filter).filter(([x]) => x !== k)))}>{FILTER_NAMES[k]}: {nice(k, v!, titles)} ✕</button>)}
        </div>
      )}
      {error && <p role="alert" className="a-card p-4 text-sm text-red-700 mb-3">{error}</p>}
      {!report.since && <div className="mb-4"><Empty>It’s on, and waiting for the first visitor. Your own visits from this browser are not counted.</Empty></div>}

      <div className={`transition-opacity ${busy ? 'opacity-60' : ''}`} aria-busy={busy}>
        <section className="a-card mb-4 md:mb-5" aria-label="Overview">
          <div className="grid grid-cols-2 md:grid-cols-5 border-b border-neutral-200">
            {tiles.map(([name, value, now, old, m]) => {
              const change = old && comparable ? Math.round(((now - old) / old) * 100) : null;
              const body = <><span className="block text-sm text-neutral-600">{name}</span><span className="block text-2xl font-semibold mt-0.5">{value}</span>
                <span className={`block text-xs mt-1 ${change === null || !change ? 'text-neutral-600' : change > 0 ? 'text-green-800' : 'text-red-700'}`}>{change === null ? 'Nothing to compare yet' : change === 0 ? 'Same as before' : `${change > 0 ? '↑' : '↓'} ${num(Math.abs(change))}% from before`}</span></>;
              const look = `p-4 text-left border-b-2 ${m && m === metric ? 'border-[#0044CC]' : 'border-transparent'}`;
              return m ? <button key={name} type="button" aria-pressed={m === metric} onClick={() => setMetric(m)} className={`${look} hover:bg-neutral-50`}>{body}</button> : <div key={name} className={look}>{body}</div>;
            })}
          </div>
          <div className="p-4 md:p-5">
            {table ? (
              <div className="max-h-72 overflow-auto"><table className="w-full text-sm"><thead><tr className="text-left text-neutral-600"><th className="font-medium py-2">When</th><th className="font-medium text-right">Visitors</th><th className="font-medium text-right">Page views</th></tr></thead>
                <tbody>{report.series.map((p) => <tr key={p.t} className="border-t border-neutral-200"><td className="py-1.5">{label(p.t, report.unit, true)}</td><td className="text-right tabular-nums">{num(p.visitors)}</td><td className="text-right tabular-nums">{num(p.views)}</td></tr>)}</tbody></table></div>
            ) : <VisitChart now={report.series} before={comparable ? report.seriesBefore : []} unit={report.unit} metric={metric} until={nepalNow()} />}
            <button type="button" className="text-sm text-[#0044CC] hover:underline min-h-[44px]" onClick={() => setTable(!table)}>{table ? 'Show as a chart' : 'Show as a table'}</button>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
          <List titles={titles} onPick={pick} tabs={[['Pages', 'path', report.pages, (r) => `${num(r.views)} views · ${time(r.seconds ?? 0)} · ${r.scroll}% scrolled`], ['First page', 'path', report.entries]]} />
          <List titles={titles} onPick={pick} tabs={[['Sources', 'source', report.source], ['Campaigns', 'campaign', report.campaign]]} />
          <List titles={titles} onPick={pick} tabs={[['Countries', 'country', report.country], ['Cities', 'city', report.city], ['Languages', 'language', report.language]]} />
          <List titles={titles} onPick={pick} tabs={[['Devices', 'device', report.device], ['Browsers', 'browser', report.browser], ['Systems', 'os', report.os]]} />
          <Actions report={report} />
          <Hours hours={report.hours} />
        </div>
      </div>

      <div className="a-card p-4 md:p-5 mt-5 text-sm">
        <Check label="Don’t count my own visits from this browser" value={skipping} onChange={(v) => { try { localStorage.setItem(OWN, v ? '1' : '0'); setSkipping(v); toast(v ? 'Your visits from this browser are skipped.' : 'Your visits from this browser are counted.'); } catch { toast('This browser blocks saving that choice.', true); } }} />
        <ul className="text-neutral-600 space-y-1.5 mt-2 list-disc pl-5">
          <li>“Stayed to look” means they opened a second page or stayed 10 seconds or more.</li>
          <li>The same person on two different days counts as two visitors, because nothing is saved to recognise them.</li>
          <li>To follow a post or ad, share your link like this: <span className="break-all">prasiddha.design/?utm_source=instagram&utm_campaign=dashain</span>. It shows under Campaigns.</li>
        </ul>
      </div>
    </>
  );
};
