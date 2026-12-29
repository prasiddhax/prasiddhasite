import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Profile, ROLE_INFO, Role, db, run, upload, when } from './client';
import { Empty, Loading, MediaFile, PageHead, Select, Text, listMedia, useLoad, useMe, useToast } from './ui';

/** Runs an action and reports the result. */
const useAct = () => {
  const toast = useToast();
  return async (fn: () => Promise<unknown>, ok?: string) => {
    try { await fn(); if (ok) toast(ok); return true; } catch (e) { toast((e as Error).message, true); return false; }
  };
};
const copy = (t: string) => navigator.clipboard.writeText(t);

export const Dashboard: React.FC = () => {
  const me = useMe();
  const staff = me.role !== 'author';
  const count = async (table: string, f: (q: any) => any = (q) => q) => { const { count, error } = await f(db.from(table).select('*', { count: 'exact', head: true })); if (error) throw new Error('Could not load. Please try again.'); return count ?? 0; };
  const { data, error } = useLoad(async () => ({
    live: await count('posts', (q) => (staff ? q : q.eq('author_id', me.id)).eq('status', 'published')),
    review: await count('posts', (q) => q.eq('status', 'review')),
    drafts: await count('posts', (q) => q.eq('status', 'draft')),
    projects: staff ? await count('projects', (q) => q.eq('status', 'published')) : 0,
    unread: staff ? await count('messages', (q) => q.eq('read', false)) : 0,
  }));
  if (!data) return <Loading error={error} />;
  const items: [string, number, string][] = [
    ...(staff ? [['Unread messages', data.unread, '/admin/messages'], ['Waiting for review', data.review, '/admin/articles']] as [string, number, string][] : [['In review', data.review, '/admin/articles']] as [string, number, string][]),
    ['Drafts', data.drafts, '/admin/articles'], ['Published articles', data.live, '/admin/articles'],
    ...(staff ? [['Live projects', data.projects, '/admin/portfolio']] as [string, number, string][] : []),
  ];
  return (
    <>
      <PageHead title={me.name ? `Hello, ${me.name.split(' ')[0]}` : 'Hello'}>
        <Link to="/admin/articles/new" className="a-btn a-primary">New article</Link>
        {staff && <Link to="/admin/portfolio/new" className="a-btn">New project</Link>}
      </PageHead>
      <ul className="a-card divide-y divide-neutral-200">
        {items.map(([label, n, to]) => <li key={label}><Link to={to} className="flex justify-between items-center p-4 hover:bg-neutral-50"><span>{label}</span><span className="text-xl font-semibold tabular-nums">{n}</span></Link></li>)}
      </ul>
    </>
  );
};

export const Messages: React.FC = () => {
  const act = useAct();
  const { data, error, reload } = useLoad(() => run(db.from('messages').select('*').order('created_at', { ascending: false }).limit(300)) as Promise<any[]>);
  return (
    <>
      <PageHead title="Messages" note="Sent from the contact form on your website." />
      {!data ? <Loading error={error} /> : data.length === 0 ? <Empty>No messages yet.</Empty> : (
        <ul className="space-y-3">
          {data.map((m) => (
            <li key={m.id} className={`a-card p-4 md:p-5 ${m.read ? '' : 'border-[#0044CC]'}`}>
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 mb-3"><span className="font-semibold break-words">{m.name}{!m.read && <span className="ml-2 text-xs font-medium text-[#0044CC]">New</span>}</span><span className="text-xs text-neutral-600">{when(m.created_at)}</span></div>
              <p className="whitespace-pre-line break-words mb-4">{m.message}</p>
              <div className="flex flex-wrap gap-2">
                <a className="a-btn a-primary" href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent('Re: your message to Prasiddha')}`}>Reply</a>
                <button className="a-btn" onClick={() => act(() => run(db.from('messages').update({ read: !m.read }).eq('id', m.id)).then(reload))}>{m.read ? 'Mark unread' : 'Mark read'}</button>
                <button className="a-btn a-danger" onClick={() => confirm(`Delete the message from ${m.name}?`) && act(() => run(db.from('messages').delete().eq('id', m.id)).then(reload), 'Deleted')}>Delete</button>
              </div>
              <p className="text-xs text-neutral-600 mt-3 break-all">{m.email}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

export const Subscribers: React.FC = () => {
  const act = useAct();
  const { data, error, reload } = useLoad(async () => {
    const all: any[] = [];
    for (let from = 0; ; from += 1000) { // the database returns at most 1000 at a time
      const page = await run(db.from('subscribers').select('*').order('created_at', { ascending: false }).order('id').range(from, from + 999)) as any[];
      all.push(...page); if (page.length < 1000) return all;
    }
  });
  const download = () => {
    const cell = (s: string) => `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
    const url = URL.createObjectURL(new Blob([`email,joined\n${data!.map((s) => `${cell(s.email)},${s.created_at}`).join('\n')}`], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: 'newsletter-subscribers.csv' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  return (
    <>
      <PageHead title="Newsletter" note="People who signed up on the Archive page. This keeps the list; it does not send emails.">{!!data?.length && <button className="a-btn" onClick={download}>Download list</button>}</PageHead>
      {!data ? <Loading error={error} /> : data.length === 0 ? <Empty>No subscribers yet.</Empty> : (
        <ul className="a-card divide-y divide-neutral-200">{data.map((s) => (
          <li key={s.id} className="flex items-center gap-3 p-3 md:p-4"><span className="flex-1 min-w-0"><span className="block break-all">{s.email}</span><span className="text-xs text-neutral-600">{when(s.created_at)}</span></span>
            <button className="a-btn a-danger" onClick={() => confirm(`Remove ${s.email}?`) && act(() => run(db.from('subscribers').delete().eq('id', s.id)).then(reload), 'Removed')}>Remove</button></li>
        ))}</ul>
      )}
    </>
  );
};

export const Media: React.FC = () => {
  const act = useAct();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState('');
  const [end, setEnd] = useState(false);
  const { data, error, reload, setData } = useLoad(async () => { const f = await listMedia(); setEnd(f.length < 60); return f; });
  const add = async (files: File[]) => {
    for (let i = 0; i < files.length; i++) { setBusy(`Uploading ${i + 1} of ${files.length}…`); await act(() => upload(files[i])); }
    setBusy(''); if (input.current) input.current.value = ''; await reload();
  };
  const remove = (f: MediaFile) => confirm('Delete this file? Any page using it will show an empty space.') && act(async () => {
    const { data: gone, error: e } = await db.storage.from('media').remove([f.name]);
    if (e || !gone?.length) throw new Error(e?.message ?? 'You can only delete files you uploaded.');
    await reload();
  }, 'Deleted');
  return (
    <>
      <PageHead title="Media" note="Photos are made smaller automatically so the site stays fast.">
        <button className="a-btn a-primary" disabled={!!busy} onClick={() => input.current?.click()}>{busy || 'Upload files'}</button>
        <input ref={input} type="file" multiple className="hidden" aria-label="Upload files" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,video/mp4" onChange={(e) => add([...(e.target.files ?? [])])} />
      </PageHead>
      {!data ? <Loading error={error} /> : data.length === 0 ? <Empty>No files yet.</Empty> : (
        <>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">{data.map((f) => (
            <li key={f.name} className="a-card overflow-hidden">
              <a href={f.url} target="_blank" rel="noopener noreferrer" className="block aspect-square bg-neutral-100">{f.type.startsWith('image/') ? <img src={f.url} alt="" loading="lazy" className="w-full h-full object-cover" /> : <span className="flex h-full items-center justify-center font-semibold text-neutral-600">{f.type === 'application/pdf' ? 'PDF' : 'Video'}</span>}</a>
              <div className="p-2"><p className="text-xs truncate mb-2" title={f.name}>{f.name.replace(/^\d+-/, '')} · {Math.max(1, Math.round(f.size / 1024))} KB</p>
                <div className="flex flex-wrap gap-1"><button className="a-btn !px-2 flex-1" onClick={() => act(() => copy(f.url), 'Link copied')}>Copy link</button><button className="a-btn a-danger !px-3" aria-label={`Delete ${f.name}`} onClick={() => remove(f)}>✕</button></div></div>
            </li>
          ))}</ul>
          {!end && <button className="a-btn mt-5" onClick={() => act(async () => { const more = await listMedia(data.length); setEnd(more.length < 60); setData([...data, ...more]); })}>Show more</button>}
        </>
      )}
    </>
  );
};

const ROLES = Object.entries(ROLE_INFO).map(([k, r]) => [k, r.label] as [string, string]);
const inviteLink = (i: { email: string; code: string }) => `${location.origin}/admin/join?email=${encodeURIComponent(i.email)}&code=${i.code}`;

export const People: React.FC = () => {
  const me = useMe();
  const act = useAct();
  const { data, error, reload } = useLoad(async () => ({
    people: await run(db.from('profiles').select('*').order('created_at')) as Profile[],
    invites: await run(db.from('invites').select('*').is('used_at', null).order('created_at', { ascending: false })) as any[],
  }));
  const [email, setEmail] = useState(''); const [role, setRole] = useState<Role>('author');
  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    const addr = email.trim().toLowerCase();
    const ok = await act(async () => {
      if (data!.people.some((p) => p.email === addr)) throw new Error('That person already has an account.');
      const old = data!.invites.find((i) => i.email.toLowerCase() === addr);
      if (old) await run(db.from('invites').delete().eq('id', old.id));
      await run(db.from('invites').insert({ email: addr, role }));
    }, 'Invite created. Copy the link below and send it to them.');
    if (ok) { setEmail(''); reload(); }
  };
  const update = (p: Profile, r: Role, active: boolean) => act(() => run(db.rpc('set_member', { p_id: p.id, p_role: r, p_active: active })), 'Saved').then(reload);
  return (
    <>
      <PageHead title="People" note="Who can sign in, and what each person can do." />
      <form onSubmit={invite} className="a-card p-4 md:p-6 mb-6">
        <h2 className="font-semibold mb-3">Invite someone</h2>
        <div className="grid sm:grid-cols-[1fr_180px_auto] gap-3 sm:items-end">
          <Text label="Email" type="email" required value={email} onChange={setEmail} /><Select label="Role" value={role} onChange={(r) => setRole(r as Role)} options={ROLES} /><button className="a-btn a-primary" disabled={!data}>Create invite</button>
        </div>
        <p className="text-sm text-neutral-600 mt-3">{ROLE_INFO[role].label}: {ROLE_INFO[role].can}.</p>
      </form>
      {!data ? <Loading error={error} /> : (
        <>
          {data.invites.length > 0 && <><h2 className="font-semibold mb-2">Waiting to join</h2>
            <ul className="a-card divide-y divide-neutral-200 mb-6">{data.invites.map((i) => { const old = new Date(i.expires_at) < new Date(); return (
              <li key={i.id} className="flex flex-wrap items-center gap-3 p-4"><span className="flex-1 min-w-[180px]"><span className="block break-all">{i.email}</span><span className="text-xs text-neutral-600">{ROLE_INFO[i.role as Role].label} · {old ? 'expired, invite again' : `works until ${when(i.expires_at)}`}</span></span>
                {!old && <button className="a-btn" onClick={() => act(() => copy(inviteLink(i)), 'Link copied. Send it only to them.')}>Copy link</button>}
                <button className="a-btn a-danger" onClick={() => act(() => run(db.from('invites').delete().eq('id', i.id)).then(reload), 'Invite cancelled')}>Cancel</button></li>); })}</ul></>}
          <h2 className="font-semibold mb-2">Members</h2>
          <ul className="a-card divide-y divide-neutral-200">{data.people.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 p-4">
              <span className="flex-1 min-w-[180px]"><span className="block font-medium break-words">{p.name || p.email}{p.id === me.id && ' (you)'}{!p.active && <span className="ml-2 text-xs text-red-700">Paused</span>}</span><span className="text-xs text-neutral-600 break-all">{p.email}</span></span>
              {p.id === me.id ? <span className="text-sm">{ROLE_INFO[p.role].label}</span> : <>
                <select className="a-input !w-32" aria-label={`Role for ${p.email}`} value={p.role} onChange={(e) => update(p, e.target.value as Role, p.active)}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                <button className="a-btn" onClick={() => update(p, p.role, !p.active)}>{p.active ? 'Pause' : 'Resume'}</button>
                <button className="a-btn a-danger" onClick={() => confirm(`Remove ${p.email}? Their articles stay on the site.`) && act(() => run(db.rpc('remove_member', { p_id: p.id })).then(reload), 'Removed')}>Remove</button></>}
            </li>
          ))}</ul>
          <dl className="mt-6 text-sm space-y-1">{Object.values(ROLE_INFO).map((r) => <div key={r.label}><dt className="inline font-medium">{r.label}: </dt><dd className="inline text-neutral-600">{r.can}.</dd></div>)}</dl>
        </>
      )}
    </>
  );
};

export const Activity: React.FC = () => {
  const { data, error } = useLoad(() => run(db.from('activity_log').select('*').order('id', { ascending: false }).limit(200)) as Promise<any[]>);
  return (
    <>
      <PageHead title="Activity" note="The last 200 changes, newest first." />
      {!data ? <Loading error={error} /> : data.length === 0 ? <Empty>Nothing yet.</Empty> : (
        <ul className="a-card divide-y divide-neutral-200 text-sm">{data.map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 px-4 py-3"><span className="min-w-0 break-words"><b className="font-medium">{a.actor || 'Someone'}</b> {a.action} {a.entity} “{a.label}”</span><span className="text-xs text-neutral-600">{when(a.created_at)}</span></li>)}</ul>
      )}
    </>
  );
};

export const Account: React.FC<{ refresh: () => void }> = ({ refresh }) => {
  const me = useMe(); const act = useAct();
  const [name, setName] = useState(me.name); const [pw, setPw] = useState('');
  return (
    <>
      <PageHead title="My account" note={`${me.email} · ${ROLE_INFO[me.role].label}`} />
      <div className="grid md:grid-cols-2 gap-5">
        <form className="a-card p-4 md:p-6 space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act(() => run(db.rpc('set_my_name', { p_name: name })), 'Name saved')) refresh(); }}><Text label="Your name" value={name} onChange={setName} autoComplete="name" /><button className="a-btn a-primary">Save name</button></form>
        <form className="a-card p-4 md:p-6 space-y-4" onSubmit={async (e) => { e.preventDefault(); if (pw.length < 10) return void act(async () => { throw new Error('Please use at least 10 characters.'); }); if (await act(() => run(db.auth.updateUser({ password: pw }) as any), 'Password changed')) setPw(''); }}><Text label="New password" type="password" value={pw} onChange={setPw} hint="At least 10 characters" autoComplete="new-password" /><button className="a-btn a-primary">Change password</button></form>
      </div>
    </>
  );
};
