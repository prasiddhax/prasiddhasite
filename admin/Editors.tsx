import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Post, Project } from '../types';
import { ArticleBody } from '../components/ArticleView';
import { ProjectBody } from '../components/ProjectView';
import { db, run, slugify, when } from './client';
import { Area, Check, Empty, Loading, PageHead, Select, Status, Switch, Text, moved, useDraft, useLoad, useMe, useToast } from './ui';
import { BlockEditor, FLOWERS } from './BlockEditor';
import ThumbField from './ThumbField';
import Thumb from '../components/Thumb';
import { mergeSettings, yearOf } from '../lib/content';
import { pinThumb, readThumb } from '../lib/thumb.js';

type Row<T> = T & { id: string; status: string; updated_at: string; author_id?: string };

/* ---------- Lists ---------- */

export const Articles: React.FC = () => {
  const me = useMe();
  const { data, error } = useLoad(() => run(db.from('posts').select('id,title,category,status,published_at,author_name,updated_at,author_id').order('updated_at', { ascending: false })) as Promise<Row<Post>[]>);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('');
  // Authors can also read live articles by others, but their list shows only their own.
  const mine = data?.filter((p) => me.role !== 'author' || p.author_id === me.id);
  const rows = mine?.filter((p) => (!filter || p.status === filter) && `${p.title} ${p.category} ${p.author_name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHead title="Articles" note={me.role === 'author' ? 'Write a draft, then send it for review. An editor publishes it.' : undefined}><Link to="/admin/articles/new" className="a-btn a-primary">New article</Link></PageHead>
      {!rows ? <Loading error={error} /> : mine!.length === 0 ? <Empty>No articles yet. Start with “New article”.</Empty> : (
        <>
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <input className="a-input sm:max-w-xs" type="search" placeholder="Search" aria-label="Search articles" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="a-input sm:w-44" aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">All</option><option value="published">Live and scheduled</option><option value="review">In review</option><option value="draft">Drafts</option></select>
          </div>
          <ul className="a-card divide-y divide-neutral-200">
            {rows.map((p) => (
              <li key={p.id}><Link to={`/admin/articles/${p.id}`} className="flex items-center gap-4 p-4 hover:bg-neutral-50">
                <span className="flex-1 min-w-0"><span className="block font-medium break-words">{p.title}</span><span className="text-xs text-neutral-600">{[p.category, p.author_name, `edited ${when(p.updated_at)}`].filter(Boolean).join(' · ')}</span></span>
                <Status status={p.status} at={p.published_at} />
              </Link></li>
            ))}
            {rows.length === 0 && <li className="p-6 text-neutral-600">Nothing matches.</li>}
          </ul>
        </>
      )}
    </>
  );
};

export const Projects: React.FC = () => {
  const toast = useToast();
  const { data, error, setData, reload } = useLoad(() => run(db.from('projects').select('id,title,category,year,status,thumbnail,sort_order').order('sort_order').order('created_at')) as Promise<Row<Project>[]>);
  const section = useLoad(async () => mergeSettings(await run(db.from('site_settings').select('key,value').eq('key', 'works')) as any[]).works);
  const [busy, setBusy] = useState(false);
  const allOn = section.data?.show;
  const showAll = async (show: boolean) => {
    setBusy(true);
    try {
      // Read it again first, so a heading changed a moment ago is kept.
      const rows = await run(db.from('site_settings').select('key,value').eq('key', 'works')) as any[];
      const value = { ...mergeSettings(rows).works, show };
      const saved = (rows.length ? await run(db.from('site_settings').update({ value }).eq('key', 'works').select()) : await run(db.from('site_settings').insert({ key: 'works', value }).select())) as unknown[];
      if (!saved.length) throw new Error('Your role does not allow this.');
      section.setData(value);
      toast(show ? 'Your portfolio is on the website.' : 'Your portfolio is hidden from the website.');
    } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  };
  const showOne = async (p: Row<Project>, on: boolean) => {
    setBusy(true);
    try {
      const status = on ? 'published' : 'draft';
      const saved = (await run(db.from('projects').update({ status }).eq('id', p.id).select('id'))) as unknown[];
      if (!saved.length) throw new Error('Not changed. Please reload the page and try again.');
      setData(data!.map((x) => (x.id === p.id ? { ...x, status } : x)));
      toast(!on ? `${p.title} is hidden from the website.` : allOn === false ? `${p.title} is on. It will show when you turn the whole portfolio on.` : `${p.title} is on the website.`);
    } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  };
  const move = async (from: number, to: number) => {
    const next = moved(data!, from, to);
    setData(next); setBusy(true);
    try {
      const changes = next.map((p, i) => ({ id: p.id, sort_order: (i + 1) * 10, was: p.sort_order })).filter((p) => p.sort_order !== p.was);
      await Promise.all(changes.map((c) => run(db.from('projects').update({ sort_order: c.sort_order }).eq('id', c.id))));
    } catch (e) { toast((e as Error).message, true); }
    await reload(); setBusy(false);
  };
  return (
    <>
      <PageHead title="Portfolio" note="The order here is the order on the website. Use a switch to show or hide a project."><Link to="/admin/portfolio/new" className="a-btn a-primary">New project</Link></PageHead>
      {!data ? <Loading error={error} /> : data.length === 0 ? <Empty>No projects yet.</Empty> : (
        <>
        {section.error ? <Loading error={section.error} /> : section.data && (
          <div className="a-card flex items-center gap-4 p-4 mb-4">
            <div className="flex-1 min-w-0">
              <p className="font-semibold">Show portfolio on the website</p>
              <p className="text-sm text-neutral-600">{allOn ? 'Turn off to hide the whole portfolio: the Works section, its menu link, every project page and the projects in your CV.' : 'Your whole portfolio is hidden. Nothing is deleted.'}</p>
            </div>
            <Switch label="Show portfolio on the website" on={!!allOn} disabled={busy} onChange={showAll} />
          </div>
        )}
        <ul className="a-card divide-y divide-neutral-200">
          {data.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 p-3 md:p-4">
              <Link to={`/admin/portfolio/${p.id}`} className="flex items-center gap-3 md:gap-4 flex-1 min-w-0 group">
                {readThumb(p.thumbnail).url ? <img src={p.thumbnail} alt="" loading="lazy" className="w-12 h-[60px] object-cover rounded bg-neutral-100 shrink-0" /> : <span data-theme="signature" className="w-12 rounded overflow-hidden shrink-0"><Thumb item={{ ...p, value: p.thumbnail }} /></span>}
                <span className="min-w-0"><span className="block font-medium break-words group-hover:underline">{p.title}</span><span className="text-xs text-neutral-600 block mb-1">{[p.category, p.year].filter(Boolean).join(' · ')}</span>{allOn === false && p.status === 'published' ? <span className="text-xs text-neutral-600">On, but the whole portfolio is hidden</span> : p.status === 'published' ? <Status status="published" /> : <span className="inline-block rounded px-2 py-0.5 text-xs font-medium bg-neutral-100 text-neutral-700">Hidden</span>}</span>
              </Link>
              <div className="flex flex-col-reverse items-end sm:flex-row sm:items-center gap-1 sm:gap-4 shrink-0">
              <Switch label={`Show ${p.title} on the website`} on={p.status === 'published'} disabled={busy} onChange={(on) => showOne(p, on)} />
              <div className="flex gap-1">
                <button type="button" className="a-btn !px-3" aria-label={`Move ${p.title} up`} disabled={busy || i === 0} onClick={() => move(i, i - 1)}>↑</button>
                <button type="button" className="a-btn !px-3" aria-label={`Move ${p.title} down`} disabled={busy || i === data.length - 1} onClick={() => move(i, i + 1)}>↓</button>
              </div>
              </div>
            </li>
          ))}
        </ul>
        </>
      )}
    </>
  );
};

/* ---------- Editors ---------- */

/** Loads one row, saves it, and refuses to overwrite someone else's newer save. */
function useRow<T extends object>(table: 'posts' | 'projects', path: string, blank: T) {
  const { id = 'new' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { data: row, error, setData } = useLoad(async () => (id === 'new' ? blank : await run(db.from(table).select('*').eq('id', id).single())) as Row<T>, [id]);
  const draft = useDraft<Row<T>>(`${table}:${id}`, row);
  const [busy, setBusy] = useState(false);

  const save = async (patch: Partial<Row<T>>, done: string) => {
    setBusy(true);
    try {
      const { id: _i, created_at: _c, updated_at, author_id: _a, sort_order, ...fields } = { ...draft.value, ...patch } as any;
      if (!fields.title?.trim()) throw new Error('Please add a title first.');
      fields.slug = slugify(fields.slug || fields.title);
      if (!fields.slug) throw new Error('Please add a web address using English letters or numbers.');
      // An automatic thumbnail keeps the template it has now, even if the title changes later.
      const picture = table === 'posts' ? 'cover_url' : 'thumbnail';
      fields[picture] = pinThumb({ title: fields.title, category: fields.category, year: '', value: fields[picture] });
      let saved: Row<T>;
      if (id === 'new') {
        saved = (await run(db.from(table).insert(table === 'projects' ? { ...fields, sort_order } : fields).select().single())) as Row<T>;
      } else {
        const rows = (await run(db.from(table).update(fields).eq('id', id).eq('updated_at', updated_at).select())) as unknown as Row<T>[];
        if (!rows.length) throw new Error('Not saved: this was changed somewhere else, or you can no longer edit it. Copy your new text, then reload the page.');
        saved = rows[0];
      }
      draft.clear();
      toast(done);
      if (id === 'new') nav(`${path}/${saved.id}`, { replace: true }); else setData(saved);
    } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  };
  const remove = async () => {
    if (!confirm(`Delete “${(row as any).title}” permanently? This cannot be undone.`)) return;
    try {
      const gone = (await run(db.from(table).delete().eq('id', id).select('id'))) as unknown[];
      if (!gone.length) throw new Error('Your role does not allow this.');
      draft.clear(); toast('Deleted'); nav(path);
    } catch (e) { toast((e as Error).message, true); }
  };
  return { isNew: id === 'new', row, error, busy, save, remove, ...draft };
}

const Bar: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="sticky bottom-0 z-20 -mx-4 md:mx-0 mt-8 px-4 py-3 bg-white border-t md:border md:rounded-lg md:mb-4 border-neutral-200 flex flex-wrap items-center gap-2">{children}</div>
);
const Tabs: React.FC<{ preview: boolean; set: (p: boolean) => void }> = ({ preview, set }) => (
  <div className="flex" role="group" aria-label="View">
    <button type="button" aria-pressed={!preview} className={`a-btn rounded-r-none ${!preview ? '!bg-neutral-900 !text-white' : ''}`} onClick={() => set(false)}>Edit</button>
    <button type="button" aria-pressed={preview} className={`a-btn rounded-l-none border-l-0 ${preview ? '!bg-neutral-900 !text-white' : ''}`} onClick={() => set(true)}>Preview</button>
  </div>
);
const Site: React.FC<{ children: React.ReactNode }> = ({ children }) => <div data-theme="signature" className="bg-page text-ink rounded-lg p-5 md:p-12 overflow-hidden" style={{ fontFamily: "'Space Mono', monospace" }}>{children}</div>;

const pad = (n: number) => String(n).padStart(2, '0');
const toLocal = (iso: string | null) => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

const useCategories = (table: 'posts' | 'projects') => {
  const [list, set] = useState<string[]>([]);
  useEffect(() => { db.from(table).select('category').then(({ data }) => set([...new Set((data ?? []).map((r) => r.category as string).filter(Boolean))])); }, [table]);
  return list;
};

export const ArticleEditor: React.FC = () => {
  const me = useMe();
  const [preview, setPreview] = useState(false);
  const [blank] = useState(() => ({ slug: '', title: '', description: '', category: '', author_name: me.name, cover_url: '', status: 'draft', published_at: null, blocks: [{ type: 'paragraph', text: '' }] }) as unknown as Post);
  const e = useRow<Post>('posts', '/admin/articles', blank);
  const cats = useCategories('posts');
  const v = e.value;
  if (!v) return <Loading error={e.error && 'This article could not be opened.'} />;
  const set = (p: Partial<Row<Post>>) => e.update({ ...v, ...p });
  const editor = me.role !== 'author';
  const live = v.status === 'published';
  const locked = !editor && live;
  const scheduled = v.published_at && new Date(v.published_at) > new Date();
  return (
    <>
      <PageHead title={e.isNew ? 'New article' : 'Edit article'}>
        {!e.isNew && <Status status={e.row!.status} at={e.row!.published_at} />}
        {!e.isNew && e.row!.status === 'published' && !(new Date(e.row!.published_at!) > new Date()) && <a className="a-btn" href={`/archive/${e.row!.slug}`} target="_blank" rel="noopener">View on site ↗</a>}
        <Tabs preview={preview} set={setPreview} />
      </PageHead>
      {e.banner}
      {locked && <p className="a-card p-4 mb-5 bg-amber-50 text-sm">This article is live, so only an editor or admin can change it.</p>}
      {preview ? <Site><ArticleBody post={v} /></Site> : (
        <fieldset disabled={locked} className="min-w-0 space-y-6">
          <div className="a-card p-4 md:p-6 space-y-4">
            <Text label="Title" value={v.title} onChange={(title) => set({ title, ...(e.isNew && v.slug === slugify(v.title) ? { slug: slugify(title) } : {}) })} />
            <Area label="Short description" rows={2} value={v.description} onChange={(description) => set({ description })} hint="Shown on the Archive page." />
            <div className="grid sm:grid-cols-2 gap-4">
              <Text label="Category" value={v.category} list={cats} onChange={(category) => set({ category })} hint="Pick one or type a new one." />
              <Text label="Author name" value={v.author_name} onChange={(author_name) => set({ author_name })} />
              <Text label="Web address" value={v.slug} onChange={(slug) => set({ slug })} hint={`prasiddha.design/archive/${slugify(v.slug || v.title) || '…'}${!e.isNew && live ? ' — changing this breaks old links' : ''}`} />
              {editor && <Text label="Publish date" type="datetime-local" value={toLocal(v.published_at)} onChange={(d) => set({ published_at: d ? new Date(d).toISOString() : null })} hint="Leave empty for now. A future date schedules it." />}
            </div>
          </div>
          <ThumbField item={{ title: v.title, category: v.category, year: yearOf(v.published_at ?? new Date().toISOString()), value: v.cover_url }} onChange={(cover_url) => set({ cover_url })} />
          <div><h2 className="font-semibold mb-3">Article</h2><BlockEditor blocks={v.blocks} onChange={(blocks) => set({ blocks })} /></div>
        </fieldset>
      )}
      {!locked && (
        <Bar>
          {editor ? (live
            ? <><button className="a-btn a-primary" disabled={e.busy || !e.dirty} onClick={() => e.save({}, 'Saved. The website is updated.')}>Save changes</button>
                <button className="a-btn" disabled={e.busy} onClick={() => confirm('Take this article off the website?') && e.save({ status: 'draft' }, 'Moved back to drafts')}>Unpublish</button></>
            : <><button className="a-btn a-primary" disabled={e.busy} onClick={() => e.save({ status: 'published', published_at: v.published_at ?? new Date().toISOString() }, scheduled ? `Scheduled for ${when(v.published_at)}` : 'Published')}>{scheduled ? 'Schedule' : 'Publish'}</button>
                <button className="a-btn" disabled={e.busy || (!e.dirty && !e.isNew)} onClick={() => e.save({}, 'Draft saved')}>Save draft</button></>)
            : <><button className="a-btn a-primary" disabled={e.busy || (v.status === 'review' && !e.dirty)} onClick={() => e.save({ status: 'review' }, 'Sent for review')}>{v.status === 'review' ? 'Save changes' : 'Send for review'}</button>
                <button className="a-btn" disabled={e.busy || (v.status === 'draft' && !e.dirty && !e.isNew)} onClick={() => e.save({ status: 'draft' }, 'Draft saved')}>{v.status === 'review' ? 'Move back to draft' : 'Save draft'}</button></>}
          {!e.isNew && (editor || v.status === 'draft') && <button className="a-btn a-danger" disabled={e.busy} onClick={e.remove}>Delete</button>}
          <span className="text-xs text-neutral-600 ml-auto">{e.busy ? 'Saving…' : e.dirty ? 'Unsaved changes' : ''}</span>
        </Bar>
      )}
    </>
  );
};

export const ProjectEditor: React.FC = () => {
  const [preview, setPreview] = useState(false);
  const [blank] = useState(() => ({ slug: '', title: '', category: '', year: String(new Date().getFullYear()), intro: '', role: '', tech: '', thumbnail: '', flower_type: '', offset_top: false, status: 'draft', sort_order: 0, content: [{ type: 'paragraph', text: '' }] }) as unknown as Project);
  const e = useRow<Project>('projects', '/admin/portfolio', blank);
  const cats = useCategories('projects');
  const v = e.value;
  if (!v) return <Loading error={e.error && 'This project could not be opened.'} />;
  const set = (p: Partial<Row<Project>>) => e.update({ ...v, ...p });
  const live = v.status === 'published';
  return (
    <>
      <PageHead title={e.isNew ? 'New project' : 'Edit project'}>
        {!e.isNew && <Status status={e.row!.status} />}
        {!e.isNew && e.row!.status === 'published' && <a className="a-btn" href={`/project/${e.row!.slug}`} target="_blank" rel="noopener">View on site ↗</a>}
        <Tabs preview={preview} set={setPreview} />
      </PageHead>
      {e.banner}
      {preview ? <Site><ProjectBody project={v} /></Site> : (
        <div className="space-y-6">
          <div className="a-card p-4 md:p-6 space-y-4">
            <Text label="Title" value={v.title} onChange={(title) => set({ title, ...(e.isNew && v.slug === slugify(v.title) ? { slug: slugify(title) } : {}) })} />
            <Area label="Introduction" rows={3} value={v.intro} onChange={(intro) => set({ intro })} />
            <div className="grid sm:grid-cols-2 gap-4">
              <Text label="Category" value={v.category} list={cats} onChange={(category) => set({ category })} hint="Pick one or type a new one. Used by the filter on the homepage." />
              <Text label="Year" value={v.year} onChange={(year) => set({ year })} />
              <Text label="Your role" value={v.role} onChange={(role) => set({ role })} />
              <Text label="Tools used" value={v.tech} onChange={(tech) => set({ tech })} />
              <Text label="Web address" value={v.slug} onChange={(slug) => set({ slug })} hint={`prasiddha.design/project/${slugify(v.slug || v.title) || '…'}${!e.isNew && live ? ' — changing this breaks old links' : ''}`} />
              <Select label="Flower on the project page" value={v.flower_type} onChange={(flower_type) => set({ flower_type })} options={[['', 'None'], ...FLOWERS]} />
            </div>
            <Check label="Sit slightly lower in the grid on computers" value={v.offset_top} onChange={(offset_top) => set({ offset_top })} />
          </div>
          <ThumbField item={{ title: v.title, category: v.category, year: v.year, value: v.thumbnail }} onChange={(thumbnail) => set({ thumbnail })} />
          <div><h2 className="font-semibold mb-3">Project page</h2><BlockEditor blocks={v.content} onChange={(content) => set({ content })} /></div>
        </div>
      )}
      <Bar>
        {live
          ? <><button className="a-btn a-primary" disabled={e.busy || !e.dirty} onClick={() => e.save({}, 'Saved. The website is updated.')}>Save changes</button>
              <button className="a-btn" disabled={e.busy} onClick={() => confirm('Take this project off the website?') && e.save({ status: 'draft' }, 'Hidden from the website')}>Unpublish</button></>
          : <><button className="a-btn a-primary" disabled={e.busy} onClick={() => e.save({ status: 'published' }, 'Published')}>Publish</button>
              <button className="a-btn" disabled={e.busy || (!e.dirty && !e.isNew)} onClick={() => e.save({}, 'Draft saved')}>Save draft</button></>}
        {!e.isNew && <button className="a-btn a-danger" disabled={e.busy} onClick={e.remove}>Delete</button>}
        <span className="text-xs text-neutral-600 ml-auto">{e.busy ? 'Saving…' : e.dirty ? 'Unsaved changes' : ''}</span>
      </Bar>
    </>
  );
};
