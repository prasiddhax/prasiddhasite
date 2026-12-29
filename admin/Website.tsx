import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fallback, mergeSettings } from '../lib/content';
import { Settings } from '../types';
import { db, run } from './client';
import { Area, Check, FileField, Loading, PageHead, RowTools, Text, moved, useDraft, useLoad, useToast } from './ui';

type F = { key: string; label: string; type?: 'area' | 'image' | 'pdf' | 'check' | 'list' | 'strings'; hint?: string; fields?: F[]; item?: string };
const RICH = '**bold** and [link text](https://…) work here.';

const SECTIONS: Record<Exclude<keyof Settings, 'festivals'>, { title: string; note: string; fields: F[] }> = {
  hero: { title: 'Top of homepage', note: 'Your big name and the two small lines', fields: [{ key: 'left', label: 'Name before the flower' }, { key: 'right', label: 'Name after the flower' }, { key: 'topLabel', label: 'Line above' }, { key: 'bottomLabel', label: 'Line below' }] },
  about: { title: 'About me', note: 'Photo, bio and skills. Also used in your CV', fields: [{ key: 'photo', label: 'Photo', type: 'image' }, { key: 'heading', label: 'Heading' }, { key: 'body', label: 'Bio', type: 'area', hint: RICH }, { key: 'coordinates', label: 'Coordinates' }, { key: 'place', label: 'Place' }, { key: 'columns', label: 'Skill lists', type: 'list', item: 'list', fields: [{ key: 'title', label: 'Title' }, { key: 'items', label: 'Items, one per line', type: 'area' }] }] },
  journey: { title: 'Journey & Experience', note: 'Jobs and roles on the timeline', fields: [{ key: 'heading', label: 'Heading' }, { key: 'items', label: 'Timeline', type: 'list', item: 'entry', fields: [{ key: 'year', label: 'Years' }, { key: 'title', label: 'Title' }, { key: 'link', label: 'Link (optional)' }, { key: 'description', label: 'Description', type: 'area' }] }] },
  works: { title: 'Works heading', note: 'The title above your projects', fields: [{ key: 'heading', label: 'Heading' }, { key: 'note', label: 'Small line' }] },
  marquee: { title: 'Moving text strip', note: 'Phrases that scroll across the page', fields: [{ key: 'phrases', label: 'Phrases', type: 'strings', hint: 'One per line. Leave empty to hide the strip.' }] },
  contact: { title: 'Contact', note: 'Text, availability and reply time', fields: [{ key: 'heading', label: 'Heading' }, { key: 'body', label: 'Text', type: 'area', hint: RICH }, { key: 'available', label: 'Show the green “available” light', type: 'check' }, { key: 'statusText', label: 'Status text' }, { key: 'replyNote', label: 'Reply time note' }, { key: 'email', label: 'Your email' }] },
  socials: { title: 'Social links', note: 'Shown in the menu and contact section', fields: [{ key: 'links', label: 'Links', type: 'list', item: 'link', fields: [{ key: 'label', label: 'Name' }, { key: 'short', label: 'Short name for the top bar' }, { key: 'url', label: 'Link', hint: 'https://…, or mailto:you@example.com' }] }] },
  archive: { title: 'Archive page', note: 'Heading and newsletter box', fields: [{ key: 'heading', label: 'Heading' }, { key: 'left', label: 'Small text, left' }, { key: 'right', label: 'Small text, right' }, { key: 'showNewsletter', label: 'Show the newsletter box', type: 'check' }, { key: 'newsletter', label: 'Newsletter text' }] },
  cv: { title: 'CV (PDF)', note: 'Built automatically from your site. These are the extra details', fields: [{ key: 'show', label: 'Show the “Download CV” button', type: 'check' }, { key: 'jobTitle', label: 'Job title', hint: 'Leave empty to use the line above your name on the homepage.' }, { key: 'phone', label: 'Phone number', hint: 'Anyone who downloads the CV can see this.' }, { key: 'languages', label: 'Languages, one per line', type: 'area' }, { key: 'showProjects', label: 'List your first four live projects', type: 'check' }] },
  footer: { title: 'Name in header and footer', note: 'Top bar and the line at the bottom', fields: [{ key: 'name', label: 'Name' }] },
  privacy: { title: 'Privacy policy', note: 'The legal page', fields: [{ key: 'updated', label: 'Last updated' }, { key: 'sections', label: 'Sections', type: 'list', item: 'section', fields: [{ key: 'title', label: 'Title' }, { key: 'body', label: 'Text', type: 'area' }] }] },
  seo: { title: 'Browser tab title', note: 'The name shown in the browser tab', fields: [{ key: 'title', label: 'Title' }] },
};

const Fields: React.FC<{ fields: F[]; value: any; onChange: (v: any) => void }> = ({ fields, value, onChange }) => (
  <div className="space-y-4">
    {fields.map((f) => {
      const v = value[f.key]; const set = (n: unknown) => onChange({ ...value, [f.key]: n });
      const p = { label: f.label, hint: f.hint, value: v, onChange: set };
      switch (f.type) {
        case 'area': return <Area key={f.key} {...p} />;
        case 'image': case 'pdf': return <FileField key={f.key} {...p} kind={f.type} />;
        case 'check': return <Check key={f.key} label={f.label} value={v} onChange={set} />;
        case 'strings': return <Area key={f.key} {...p} value={(v as string[]).join('\n')} onChange={(t) => set(t === '' ? [] : t.split('\n'))} />;
        case 'list': return (
          <div key={f.key}>
            <h2 className="a-label">{f.label}</h2>
            <div className="space-y-3">
              {(v as any[]).map((item, i) => (
                <div key={i} className="border border-neutral-200 rounded-md p-4">
                  <div className="flex justify-between items-center mb-3 gap-2"><span className="text-sm text-neutral-600 truncate">{item[f.fields![0].key] || `New ${f.item}`}</span>
                    <RowTools i={i} n={v.length} name={`${f.item} ${i + 1}`} move={(a, b) => set(moved(v, a, b))} remove={() => confirm(`Remove this ${f.item}?`) && set(v.filter((_: any, j: number) => j !== i))} /></div>
                  <Fields fields={f.fields!} value={item} onChange={(n) => set(v.map((x: any, j: number) => (j === i ? n : x)))} />
                </div>
              ))}
            </div>
            <button type="button" className="a-btn mt-3" onClick={() => set([...v, Object.fromEntries(f.fields!.map((x) => [x.key, '']))])}>Add {f.item}</button>
          </div>
        );
        default: return <Text key={f.key} {...p} />;
      }
    })}
  </div>
);

export const Website: React.FC = () => (
  <>
    <PageHead title="Website" note="Change the words, photo, links and other parts of the site." ><a className="a-btn" href="/" target="_blank" rel="noopener">View site ↗</a></PageHead>
    <ul className="a-card divide-y divide-neutral-200">
      {Object.entries(SECTIONS).map(([k, s]) => (
        <li key={k}><Link to={`/admin/website/${k}`} className="flex items-center justify-between gap-4 p-4 hover:bg-neutral-50"><span><span className="block font-medium">{s.title}</span><span className="text-sm text-neutral-600">{s.note}</span></span><span aria-hidden>→</span></Link></li>
      ))}
    </ul>
  </>
);

export const WebsiteSection: React.FC = () => {
  const key = useParams().key as keyof typeof SECTIONS;
  const section = SECTIONS[key];
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { data, error, setData } = useLoad(async () => {
    const rows = await run(db.from('site_settings').select('key,value,updated_at').eq('key', key)) as any[];
    return { value: (mergeSettings(rows)[key] ?? (fallback.settings as any)[key]) as any, at: rows[0]?.updated_at as string | undefined };
  }, [key]);
  const d = useDraft<any>(`settings:${key}`, data?.value);
  if (!section) return <Loading error="That section does not exist." />;
  if (!d.value) return <Loading error={error} />;
  const save = async () => {
    setBusy(true);
    try {
      const value = key === 'marquee' ? { phrases: d.value.phrases.map((s: string) => s.trim()).filter(Boolean) } : d.value;
      const rows = (data!.at
        ? await run(db.from('site_settings').update({ value }).eq('key', key).eq('updated_at', data!.at).select())
        : await run(db.from('site_settings').insert({ key, value }).select())) as any[];
      if (!rows.length) throw new Error('Not saved: someone else changed this section. Copy your text, then reload the page.');
      d.clear(); setData({ value, at: rows[0].updated_at }); toast('Saved. The website is updated.');
    } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  };
  return (
    <>
      <Link to="/admin/website" className="text-sm text-[#0044CC] hover:underline inline-block py-2">← Website</Link>
      <PageHead title={section.title} note={section.note}>{key === 'cv' && <a className="a-btn" href="/prasiddha-sharma-cv.pdf">Download current CV</a>}</PageHead>
      {d.banner}
      <div className="a-card p-4 md:p-6"><Fields fields={section.fields} value={d.value} onChange={d.update} /></div>
      <div className="sticky bottom-0 z-20 -mx-4 md:mx-0 mt-6 px-4 py-3 bg-white border-t md:border md:rounded-lg md:mb-4 border-neutral-200 flex items-center gap-3">
        <button className="a-btn a-primary" disabled={busy || !d.dirty} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
        <span className="text-xs text-neutral-600">{d.dirty ? 'Unsaved changes' : ''}</span>
      </div>
    </>
  );
};
