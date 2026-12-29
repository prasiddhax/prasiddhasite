import React, { useEffect, useRef, useState } from 'react';

export interface Point { t: string; visitors: number; views: number }
export type Metric = 'visitors' | 'views';
const BLUE = '#0044CC', GREY = '#737373';

export const label = (t: string, unit: string, long = false) => {
  if (unit === 'hour') return `${Number(t.slice(11, 13)) % 12 || 12} ${Number(t.slice(11, 13)) < 12 ? 'am' : 'pm'}`;
  const d = new Date(`${t}:00Z`);
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...(unit === 'month' ? { month: 'short', year: long ? 'numeric' : undefined } : { day: 'numeric', month: 'short', weekday: long ? 'short' : undefined }) }).format(d);
};
const niceTop = (n: number) => { if (n <= 4) return 4; const p = 10 ** Math.floor(Math.log10(n)); return [1, 2, 4, 5, 6, 8, 10].map((k) => k * p).find((k) => k >= n)!; };

/** Visitors or page views over time, with the period before it as a dashed line. */
export const VisitChart: React.FC<{ now: Point[]; before: Point[]; unit: string; metric: Metric; until: string }> = ({ now, before, unit, metric, until }) => {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(700);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width))); o.observe(box.current!); return () => o.disconnect(); }, []);
  useEffect(() => setAt(null), [now, metric]);

  const H = 250, L = 38, R = 14, T = 12, B = 28;
  const past = now.filter((p) => p.t <= until); // hours and days still to come are not zeros
  const top = niceTop(Math.max(...now.map((p) => p[metric]), ...before.map((p) => p[metric]), 0));
  const x = (i: number) => (now.length < 2 ? (L + w - R) / 2 : L + (i / (now.length - 1)) * (w - L - R));
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const path = (list: Point[]) => list.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[metric]).toFixed(1)}`).join('');
  const ticks = [0, top / 2, top].filter(Number.isInteger);
  const every = Math.max(1, Math.ceil(now.length / Math.max(2, Math.floor((w - L) / 72))));
  const old = before.slice(0, now.length);
  const name = metric === 'visitors' ? 'Visitors' : 'Page views';
  const point = at === null ? undefined : now[at];

  const move = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(now.length - 1, Math.round(((e.clientX - r.left - L) / (w - L - R)) * (now.length - 1)))));
  };
  const keys = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) { e.preventDefault(); setAt((i) => Math.max(0, Math.min(now.length - 1, (i ?? (step > 0 ? -1 : now.length)) + step))); }
  };

  return (
    <div ref={box} className="relative">
      <svg width={w} height={H} role="img" tabIndex={0} aria-label={`${name} over time. Use the left and right arrow keys to read each point.`} className="block touch-pan-y"
        onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onKeyDown={keys} onBlur={() => setAt(null)}>
        {ticks.map((v) => <g key={v}><line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="#E5E5E5" /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#525252">{v.toLocaleString('en')}</text></g>)}
        {now.map((p, i) => i % every === 0 && <text key={p.t} x={x(i)} y={H - 8} textAnchor={i === 0 && now.length > 1 ? 'start' : x(i) > w - 40 ? 'end' : 'middle'} fontSize="12" fill="#525252">{label(p.t, unit)}</text>)}
        {point && <line x1={x(at!)} x2={x(at!)} y1={T} y2={H - B} stroke="#A3A3A3" />}
        {old.length > 1 && <path d={path(old)} fill="none" stroke={GREY} strokeWidth="1.5" strokeDasharray="6 4" />}
        {past.length > 1 && <path d={`${path(past)}L${x(past.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill={BLUE} fillOpacity="0.1" />}
        {past.length > 1 && <path d={path(past)} fill="none" stroke={BLUE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
        {past.length === 1 && <circle cx={x(0)} cy={y(past[0][metric])} r="4" fill={BLUE} />}
        {point && at! < past.length && <circle cx={x(at!)} cy={y(point[metric])} r="5" fill={BLUE} stroke="#fff" strokeWidth="2" />}
      </svg>
      {point && (
        <div role="status" className="absolute top-1 z-10 pointer-events-none bg-white border border-neutral-300 rounded-md shadow-md px-3 py-2 text-sm whitespace-nowrap" style={x(at!) > w / 2 ? { right: w - x(at!) + 12 } : { left: x(at!) + 12 }}>
          <p className="text-xs text-neutral-600 mb-1">{label(point.t, unit, true)}</p>
          <p className="flex items-center gap-2"><svg width="14" height="2" aria-hidden><rect width="14" height="2" fill={BLUE} /></svg><b className="tabular-nums">{at! < past.length ? point[metric].toLocaleString('en') : '–'}</b> {name.toLowerCase()}</p>
          {old[at!] && <p className="flex items-center gap-2 text-neutral-600"><svg width="14" height="2" aria-hidden><path d="M0 1h5M9 1h5" stroke={GREY} strokeWidth="2" /></svg><b className="tabular-nums">{old[at!][metric].toLocaleString('en')}</b> on {label(old[at!].t, unit === 'hour' ? 'day' : unit, unit === 'month')}</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-neutral-700 mt-1" style={{ paddingLeft: L }}>
        <span className="flex items-center gap-2"><svg width="16" height="2" aria-hidden><rect width="16" height="2" fill={BLUE} /></svg>This period</span>
        {old.length > 1 && <span className="flex items-center gap-2"><svg width="16" height="2" aria-hidden><path d="M0 1h6M10 1h6" stroke={GREY} strokeWidth="2" /></svg>The period before</span>}
      </div>
    </div>
  );
};
