import React, { useState } from 'react';
import { mergeSettings } from '../lib/content';
import { FESTIVALS, Festival, Range, activeFestival, addDays, datesOf, isFixed, nextRange, rangeToday, today } from '../lib/festivals';
import { FestivalSettings } from '../types';
import { Piece } from '../components/FestivalPiece';
import { db, run } from './client';
import { Check, Loading, Modal, PageHead, useLoad, useToast } from './ui';

const show = (day: string, year = true) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', ...(year && { year: 'numeric' }), timeZone: 'UTC' }).format(new Date(day));
const showRange = ([a, b]: Range) => (a === b ? show(a) : `${show(a, a.slice(0, 4) !== b.slice(0, 4))} – ${show(b)}`);

const Dates: React.FC<{ festival: Festival; settings: FestivalSettings; busy: boolean; onSave: (dates: Range[] | null) => void; onClose: () => void }> = ({ festival, settings, busy, onSave, onClose }) => {
  const [rows, setRows] = useState<Range[]>(() => datesOf(festival, settings).filter((r) => r[1] >= today()));
  const [error, setError] = useState('');
  const set = (i: number, side: 0 | 1, v: string) => setRows(rows.map((r, j) => (j !== i ? r : side ? [r[0], v] : [v, r[1] < v ? v : r[1]])));
  const save = () => {
    if (rows.some((r) => !r[0] || !r[1])) return setError('Please fill in every date, or remove the empty row.');
    if (rows.some((r) => r[1] < r[0])) return setError('The last day can’t be before the first day.');
    onSave([...rows].sort((a, b) => a[0].localeCompare(b[0])));
  };
  return (
    <Modal title={`${festival.name} dates`} onClose={onClose}>
      <p className="text-sm text-neutral-600 mb-4">It turns on by itself at midnight Nepal time on the first day, and off after the last day.</p>
      <ul className="space-y-3">
        {rows.map((r, i) => (
          <li key={i} className="flex flex-wrap items-end gap-3 border-b border-neutral-200 pb-3">
            {(['First day', 'Last day'] as const).map((label, side) => (
              <label key={label} className="flex-1 min-w-[130px]"><span className="a-label">{label}</span><input type="date" className="a-input" value={r[side]} min={side ? r[0] : undefined} onChange={(e) => set(i, side as 0 | 1, e.target.value)} /></label>
            ))}
            <button type="button" className="a-btn a-danger" aria-label={`Remove ${r[0]}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button>
          </li>
        ))}
      </ul>
      {!rows.length && <p className="text-sm text-neutral-600">No dates. It will only show if you turn it on yourself.</p>}
      {error && <p role="alert" className="text-sm text-red-700 mt-3">{error}</p>}
      <div className="flex flex-wrap gap-2 mt-5">
        <button type="button" className="a-btn a-primary" disabled={busy} onClick={save}>Save dates</button>
        <button type="button" className="a-btn" onClick={() => setRows([...rows, ['', '']])}>Add a date</button>
        {settings.dates[festival.key] && <button type="button" className="a-btn" disabled={busy} onClick={() => onSave(null)}>Use the original dates</button>}
      </div>
    </Modal>
  );
};

const without = <T,>(o: Record<string, T>, key: string) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));

export const Festivals: React.FC = () => {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Festival>();
  const { data, error, setData, reload } = useLoad(async () => {
    const rows = await run(db.from('site_settings').select('key,value,updated_at').eq('key', 'festivals')) as any[];
    return { value: mergeSettings(rows).festivals, at: rows[0]?.updated_at as string | undefined };
  });
  if (!data) return <Loading error={error} />;

  const s = data.value;
  const day = today();
  const now = activeFestival(s, day);
  const manual = !!now && s.on === now.key;
  const changed = manual || !!s.on || !s.auto || Object.values(s.skip).some((d) => d >= day);
  // The next festival that will really show, after clashes and switched-off ones are settled.
  let next: { f: Festival; day: string } | undefined;
  for (let i = 1; i < 366 && !next; i++) { const d = addDays(day, i); const f = activeFestival({ ...s, on: '' }, d); if (f && f.key !== now?.key) next = { f, day: d }; }
  const ending = FESTIVALS.filter((f) => { const last = datesOf(f, s, day).map((r) => r[1]).sort().at(-1); return !isFixed(f.key) && (!last || last < addDays(day, 180)); });

  const save = async (value: FestivalSettings, message: (now?: Festival) => string) => {
    setBusy(true);
    try {
      const rows = (data.at
        ? await run(db.from('site_settings').update({ value }).eq('key', 'festivals').eq('updated_at', data.at).select())
        : await run(db.from('site_settings').insert({ key: 'festivals', value }).select())) as any[];
      if (!rows.length) { await reload(); throw new Error('Someone else just changed this. The page is up to date now, so please try again.'); }
      setData({ value, at: rows[0].updated_at });
      setEditing(undefined);
      toast(message(activeFestival(value, day)));
    } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  };
  const turnOn = (f: Festival) => save({ ...s, on: f.key, until: '', skip: without(s.skip, f.key) }, () => `${f.name} is on your website now.`);
  const turnOff = (f: Festival) => {
    const r = rangeToday(f, s, day);
    save({ ...s, on: s.on === f.key ? '' : s.on, until: '', skip: r ? { ...s.skip, [f.key]: r[1] } : s.skip },
      (n) => `${f.name} is off. ${n ? `${n.name} is showing instead, because today is one of its dates.` : 'Your normal flower is back.'}`);
  };

  return (
    <>
      <PageHead title="Festivals" note="Each festival turns on and off by itself on its dates, in Nepal time. You can also switch any of them yourself. One shows at a time.">
        <a className="a-btn" href="/" target="_blank" rel="noopener">View site ↗</a>
      </PageHead>

      <section className="a-card p-4 md:p-6 mb-6 flex flex-col sm:flex-row gap-5 sm:gap-7" aria-label="Showing now">
        <div className="bg-[#0044CC] h-44 sm:w-44 shrink-0 rounded-md flex items-center justify-center">
          <Piece festival={now ?? FESTIVALS[0]} theme="signature" className={`h-32 ${now ? '' : 'hidden'}`} />
          {!now && <span className="text-white text-sm">Your flower</span>}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-green-800">On your website now</p>
          <h2 className="text-xl font-semibold mt-0.5">{now ? now.name : 'No festival'}</h2>
          <p className="text-sm text-neutral-600 mt-1">
            {!now ? 'The normal flower and “Scroll to explore”.'
              : manual ? (s.until ? `You turned this on. It turns off after ${show(s.until)}.` : 'You turned this on. It stays until you turn it off.')
              : `On by date until ${show(rangeToday(now, s, day)![1])}.`}
            {next && s.auto && !manual && ` Next is ${next.f.name}, from ${show(next.day)}.`}
          </p>
          {manual && (
            <label className="block mt-3 max-w-[220px]"><span className="a-label">Turn off after (optional)</span>
              <input type="date" className="a-input" min={day} value={s.until} disabled={busy} onChange={(e) => (!e.target.value || e.target.value >= day) && save({ ...s, until: e.target.value }, () => (e.target.value ? `Turns off after ${show(e.target.value)}.` : 'It stays until you turn it off.'))} /></label>
          )}
          <div className="flex flex-wrap gap-2 mt-4">
            {now && <button type="button" className="a-btn" disabled={busy} onClick={() => turnOff(now)}>Turn off</button>}
            {changed && <button type="button" className="a-btn a-primary" disabled={busy} onClick={() => save({ ...s, auto: true, on: '', until: '', skip: {} }, (n) => `Back to automatic. ${n ? `${n.name} is showing.` : 'No festival today.'}`)}>Back to automatic</button>}
          </div>
          <div className="mt-2"><Check label="Turn festivals on by date" value={s.auto} onChange={(auto) => !busy && save({ ...s, auto }, () => (auto ? 'Festivals follow their dates again.' : 'Festivals only show when you turn them on.'))} /></div>
        </div>
      </section>

      {ending.length > 0 && <p className="border border-amber-300 bg-amber-50 rounded-md p-4 text-sm mb-6">The saved dates run out soon for {ending.map((f) => f.name).join(', ')}. Press “Dates” to add the next ones.</p>}

      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
        {FESTIVALS.map((f) => {
          const on = now?.key === f.key;
          const r = nextRange(f, s, day);
          return (
            <li key={f.key} className={`a-card overflow-hidden flex flex-col ${on ? 'ring-2 ring-[#0044CC]' : ''}`}>
              <div className="bg-[#0044CC] h-32 flex items-center justify-center"><Piece festival={f} theme="signature" className="h-24" /></div>
              <div className="p-3 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-medium leading-snug pt-2.5">{f.name}</h3>
                  <button type="button" role="switch" aria-checked={on} aria-label={f.name} disabled={busy} onClick={() => (on ? turnOff(f) : turnOn(f))} className="shrink-0 h-11 -mr-1 px-1 flex items-center disabled:opacity-50">
                    <span className={`block w-10 h-6 rounded-full p-[3px] transition-colors ${on ? 'bg-[#0044CC]' : 'bg-neutral-400'}`}><span className={`block w-[18px] h-[18px] rounded-full bg-white transition-transform ${on ? 'translate-x-4' : ''}`} /></span>
                  </button>
                </div>
                <p className="text-xs text-neutral-600 mb-2">{r ? showRange(r) : 'No dates saved'}</p>
                <div className="mt-auto flex gap-4 text-sm text-[#0044CC]">
                  <button type="button" className="min-h-[44px] hover:underline" aria-label={`${f.name} dates`} onClick={() => setEditing(f)}>Dates</button>
                  <a className="min-h-[44px] inline-flex items-center hover:underline" aria-label={`Preview ${f.name}`} href={`/?festival=${f.key}`} target="_blank" rel="noopener">Preview</a>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-neutral-600 mt-6">Moon festivals can move by a day when the official calendar comes out, so check the date before a big one. If two fall on the same day, your birthday, Dashain, Tihar and Chhath show first, then the shorter one.</p>

      {editing && <Dates festival={editing} settings={s} busy={busy} onClose={() => setEditing(undefined)}
        onSave={(d) => save({ ...s, dates: d ? { ...s.dates, [editing.key]: d } : without(s.dates, editing.key) }, () => `${editing.name} dates saved.`)} />}
    </>
  );
};
