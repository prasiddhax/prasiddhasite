import React, { useId, useRef, useState } from 'react';
import Thumb from '../components/Thumb';
import { Template, TEMPLATES, ThumbItem, readThumb, templateFor, writeThumb } from '../lib/thumb.js';
import { FileField } from './ui';

type Tab = 'auto' | 'photo' | 'own';
const TABS: [Tab, string][] = [['auto', 'Automatic'], ['photo', 'Automatic with my photo'], ['own', 'My own picture']];

/** Picks the thumbnail of a project or article. Doing nothing is fine: it is made from the title. */
const ThumbField: React.FC<{ item: ThumbItem; onChange: (value: string) => void }> = ({ item, onChange }) => {
  const t = readThumb(item.value);
  const id = useId();
  const [tab, setTab] = useState<Tab>(t.mode);
  // Pictures are remembered while you try the other tabs.
  const kept = useRef({ photo: t.photo, url: t.url, auto: { template: t.template, seed: t.seed, words: t.words } });
  if (t.photo) kept.current.photo = t.photo;
  if (t.url) kept.current.url = t.url;
  if (t.mode !== 'own' && item.value) kept.current.auto = { template: t.template, seed: t.seed, words: t.words };

  const update = (p: Partial<typeof t>) => onChange(writeThumb({ ...t, ...p }));
  const open = (next: Tab) => {
    setTab(next);
    const { photo, url, auto } = kept.current;
    if (next === 'own') { if (url) onChange(url); } else onChange(writeThumb({ ...auto, photo: next === 'photo' ? photo : '' }));
  };
  const template = templateFor(item);
  const surprise = () => {
    const others = TEMPLATES.filter(([k]) => k !== template);
    update({ template: others[Math.floor(Math.random() * others.length)][0], seed: 1 + Math.floor(Math.random() * 9999) });
  };
  const own = t.mode === 'own';
  return (
    <section className="a-card p-4 md:p-6" aria-labelledby={id}>
      <h2 id={id} className="font-semibold mb-3">Thumbnail</h2>
      <div className="flex flex-wrap gap-2 mb-5" role="group" aria-label="Kind of thumbnail">
        {TABS.map(([k, name]) => <button key={k} type="button" aria-pressed={tab === k} className={`a-btn ${tab === k ? 'a-primary' : ''}`} onClick={() => open(k)}>{name}</button>)}
      </div>
      <div className="flex flex-col sm:flex-row gap-6">
        <div data-theme="signature" className="w-full max-w-[240px] shrink-0 self-start" data-testid="thumb-preview">
          {own ? <img src={t.url} alt="Your picture" className="w-full aspect-[4/5] object-cover bg-neutral-100" /> : <Thumb item={item} />}
        </div>
        <div className="flex-1 min-w-0 space-y-5">
          {tab === 'auto' && (
            <div>
              <p className="a-label">Template</p>
              <div className="grid grid-cols-3 xl:grid-cols-6 gap-3" role="group" aria-label="Template">
                {(TEMPLATES as [Template, string][]).map(([k, name]) => (
                  <button key={k} type="button" aria-pressed={template === k} onClick={() => update({ template: k })} className="text-left group min-w-0">
                    <span data-theme="signature" className={`block rounded-sm ring-2 ring-offset-2 ${template === k ? 'ring-[#0044CC]' : 'ring-transparent group-hover:ring-neutral-300'}`}><Thumb item={{ ...item, value: writeThumb({ ...t, photo: '', template: k }) }} /></span>
                    <span className={`block text-xs mt-2 ${template === k ? 'font-semibold' : 'text-neutral-600'}`}>{name}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-4">
                <button type="button" className="a-btn" onClick={surprise}>Surprise me</button>
                <span className="text-xs text-neutral-600">Picks another template and pattern.</span>
              </div>
            </div>
          )}
          {tab === 'photo' && <FileField label="Your photo" value={t.photo} onChange={(photo) => { if (!photo) kept.current.photo = ''; update({ photo }); }} hint="A plain photo, without words. The title is added for you." />}
          {tab === 'own' && <FileField label="Your picture" value={t.url} onChange={(url) => { if (!url) kept.current.url = ''; onChange(url); }} hint="Portrait 4:5 works best. The title is written below it. Until you add one, the automatic thumbnail is used." />}
          {tab !== 'own' && (
            <div>
              <label className="a-label" htmlFor={`${id}w`}>Words on the thumbnail (optional)</label>
              <input id={`${id}w`} className="a-input" maxLength={120} value={t.words} placeholder={item.title ? `Uses the title: ${item.title}` : 'Uses the title'} onChange={(e) => update({ words: e.target.value })} />
              <p className="a-hint">Only fill this in if you want shorter words than the real title.</p>
            </div>
          )}
          <div>
            <p className="a-label">When shared</p>
            <div data-theme="signature" className="max-w-[280px]"><Thumb item={item} share /></div>
            <p className="a-hint">What people see on WhatsApp, Facebook and LinkedIn.</p>
          </div>
        </div>
      </div>
    </section>
  );
};
export default ThumbField;
