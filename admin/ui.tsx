import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { Profile, db, run, upload } from './client';

export const Me = createContext<Profile>(null as unknown as Profile);
export const useMe = () => useContext(Me);

const ToastCtx = createContext<(msg: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export const Toasts: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [t, setT] = useState<{ msg: string; bad?: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((msg: string, bad?: boolean) => {
    clearTimeout(timer.current); setT({ msg, bad });
    timer.current = setTimeout(() => setT(null), bad ? 8000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div role="status" className="fixed z-[90] bottom-20 md:bottom-6 inset-x-4 md:left-auto md:right-6 md:max-w-sm">
        {t && <div className={`rounded-md px-4 py-3 text-sm text-white shadow-lg ${t.bad ? 'bg-red-700' : 'bg-neutral-900'}`}>{t.msg}</div>}
      </div>
    </ToastCtx.Provider>
  );
};

/** Loads data, with reload. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const latest = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(() => {
    const n = ++latest.current;
    return fn().then((d) => { if (n === latest.current) { setData(d); setError(''); } }).catch((e) => { if (n === latest.current) setError(e.message); });
  }, deps);
  useEffect(() => { setData(undefined); reload(); }, [reload]);
  return { data, error, reload, setData };
}

export const Loading: React.FC<{ error?: string }> = ({ error }) =>
  error ? <p role="alert" className="a-card p-5 text-red-700">{error}</p> : <p className="p-5 text-neutral-600">Loading…</p>;

export const PageHead: React.FC<{ title: string; note?: string; children?: React.ReactNode }> = ({ title, note, children }) => (
  <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
    <div className="min-w-0"><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{note && <p className="text-sm text-neutral-600 mt-1 max-w-2xl">{note}</p>}</div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </div>
);

export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => <div className="a-card p-8 text-center text-neutral-600">{children}</div>;

const STATUS: Record<string, string> = { published: 'bg-green-100 text-green-900', scheduled: 'bg-blue-100 text-blue-900', review: 'bg-amber-100 text-amber-900', draft: 'bg-neutral-200 text-neutral-800' };
export const Status: React.FC<{ status: string; at?: string | null }> = ({ status, at }) => {
  const s = status === 'published' && at && new Date(at) > new Date() ? 'scheduled' : status;
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS[s]}`}>{{ published: 'Live', scheduled: 'Scheduled', review: 'In review', draft: 'Draft' }[s]}</span>;
};

export const Field: React.FC<{ label: string; hint?: string; children: (id: string) => React.ReactNode }> = ({ label, hint, children }) => {
  const id = useId();
  return <div className="min-w-0"><label htmlFor={id} className="a-label">{label}</label>{children(id)}{hint && <p className="a-hint">{hint}</p>}</div>;
};

/** React copies a normal field's value into the page's HTML. This keeps a typed password out of it. */
const PasswordInput: React.FC<{ id: string; value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>> = ({ value, onChange, ...rest }) => {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!value && ref.current) ref.current.value = ''; }, [value]);
  return <input {...rest} ref={ref} className="a-input" onChange={(e) => onChange(e.target.value)} />;
};

export const Text: React.FC<{ label: string; value: string; onChange: (v: string) => void; hint?: string; list?: string[]; placeholder?: string; type?: string; required?: boolean; autoComplete?: string }> =
  ({ label, value, onChange, hint, list, ...rest }) => (
    <Field label={label} hint={hint}>{(id) => rest.type === 'password' ? <PasswordInput id={id} value={value} onChange={onChange} {...rest} /> : (
      <><input id={id} className="a-input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} list={list ? `${id}-l` : undefined} {...rest} />
        {list && <datalist id={`${id}-l`}>{list.map((o) => <option key={o} value={o} />)}</datalist>}</>
    )}</Field>
  );

export const Area: React.FC<{ label: string; value: string; onChange: (v: string) => void; hint?: string; rows?: number; onPaste?: React.ClipboardEventHandler<HTMLTextAreaElement> }> =
  ({ label, value, onChange, hint, rows = 4, onPaste }) => {
    const lines = Math.min(24, Math.max(rows, (value ?? '').split('\n').reduce((n, l) => n + 1 + Math.floor(l.length / 85), 0)));
    return <Field label={label} hint={hint}>{(id) => <textarea id={id} rows={lines} className="a-input leading-relaxed" value={value ?? ''} onPaste={onPaste} onChange={(e) => onChange(e.target.value)} />}</Field>;
  };

export const Select: React.FC<{ label: string; value: string; onChange: (v: string) => void; options: [string, string][]; hint?: string }> = ({ label, value, onChange, options, hint }) => (
  <Field label={label} hint={hint}>{(id) => <select id={id} className="a-input" value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}</Field>
);

export const Check: React.FC<{ label: string; value: boolean; onChange: (v: boolean) => void }> = ({ label, value, onChange }) => (
  <label className="flex items-center gap-3 min-h-[44px] text-sm font-medium"><input type="checkbox" className="w-5 h-5 accent-[#0044CC]" checked={!!value} onChange={(e) => onChange(e.target.checked)} />{label}</label>
);

export const Switch: React.FC<{ label: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }> = ({ label, on, disabled, onChange }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className="shrink-0 min-h-[44px] inline-flex items-center gap-2 text-sm font-medium disabled:opacity-50">
    <span className={`w-11 h-6 rounded-full p-0.5 transition-colors ${on ? 'bg-[#0044CC]' : 'bg-neutral-400'}`} aria-hidden><span className={`block w-5 h-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} /></span>
    <span className="w-7 text-left" aria-hidden>{on ? 'On' : 'Off'}</span>
  </button>
);

export const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()}
      className="w-[calc(100%-2rem)] max-w-3xl max-h-[88vh] rounded-lg p-0 backdrop:bg-black/50 text-neutral-900">
      <div className="p-5">
        <div className="flex items-center justify-between mb-4"><h2 className="text-lg font-semibold">{title}</h2><button type="button" className="a-btn" onClick={onClose}>Close</button></div>
        {children}
      </div>
    </dialog>
  );
};

export interface MediaFile { name: string; url: string; type: string; size: number; created_at: string }
export async function listMedia(offset = 0): Promise<MediaFile[]> {
  const files = await run(db.storage.from('media').list('', { limit: 60, offset, sortBy: { column: 'created_at', order: 'desc' } }) as any) as any[];
  return files.filter((f) => f.id).map((f) => ({ name: f.name, url: db.storage.from('media').getPublicUrl(f.name).data.publicUrl, type: f.metadata?.mimetype ?? '', size: f.metadata?.size ?? 0, created_at: f.created_at }));
}

/** Upload a file, pick one already uploaded, or paste a link. */
export const FileField: React.FC<{ label: string; value: string; onChange: (url: string) => void; kind?: 'image' | 'pdf' | 'video'; hint?: string }> = ({ label, value, onChange, kind = 'image', hint }) => {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const accept = { image: 'image/jpeg,image/png,image/webp,image/gif', pdf: 'application/pdf', video: 'video/mp4' }[kind];
  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try { onChange(await upload(f)); } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
    if (input.current) input.current.value = '';
  };
  return (
    <Field label={label} hint={hint}>{(id) => (
      <div className="flex gap-3 items-start">
        {kind === 'image' && (value ? <img src={value} alt="" className="w-20 h-20 object-cover rounded border border-neutral-200 bg-neutral-100 shrink-0" /> : <div className="w-20 h-20 rounded border border-dashed border-neutral-300 shrink-0" />)}
        <div className="flex-1 min-w-0 space-y-2">
          <input id={id} className="a-input" value={value ?? ''} placeholder="Upload, choose, or paste a link" onChange={(e) => onChange(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="a-btn" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : 'Upload'}</button>
            <button type="button" className="a-btn" onClick={() => setPicking(true)}>Choose</button>
            {value && <button type="button" className="a-btn a-danger" onClick={() => onChange('')}>Clear</button>}
          </div>
          <input ref={input} type="file" accept={accept} className="hidden" aria-label={`Upload ${label}`} onChange={(e) => pick(e.target.files?.[0])} />
        </div>
        {picking && <Picker kind={kind} onClose={() => setPicking(false)} onPick={(u) => { onChange(u); setPicking(false); }} />}
      </div>
    )}</Field>
  );
};

const Picker: React.FC<{ kind: string; onClose: () => void; onPick: (url: string) => void }> = ({ kind, onClose, onPick }) => {
  const { data, error } = useLoad(() => listMedia());
  const files = data?.filter((f) => (kind === 'pdf' ? f.type === 'application/pdf' : f.type.startsWith(`${kind}/`)));
  return (
    <Modal title="Choose a file" onClose={onClose}>
      {!files ? <Loading error={error} /> : files.length === 0 ? <p className="text-neutral-600">Nothing uploaded yet.</p> : (
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {files.map((f) => (
            <button key={f.name} type="button" title={f.name} onClick={() => onPick(f.url)} className="aspect-square border border-neutral-200 rounded overflow-hidden hover:border-[#0044CC] text-xs break-all">
              {f.type.startsWith('image/') ? <img src={f.url} alt={f.name} loading="lazy" className="w-full h-full object-cover" /> : <span className="p-2 block">{f.name.replace(/^\d+-/, '')}</span>}
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
};

/** Up / down / remove buttons used by every list. */
export const RowTools: React.FC<{ i: number; n: number; move: (from: number, to: number) => void; remove: () => void; name: string }> = ({ i, n, move, remove, name }) => (
  <div className="flex gap-1 shrink-0">
    <button type="button" className="a-btn !px-3" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button>
    <button type="button" className="a-btn !px-3" aria-label={`Move ${name} down`} disabled={i === n - 1} onClick={() => move(i, i + 1)}>↓</button>
    <button type="button" className="a-btn a-danger !px-3" aria-label={`Remove ${name}`} onClick={remove}>✕</button>
  </div>
);
export const moved = <T,>(a: T[], from: number, to: number) => { const c = [...a]; c.splice(to, 0, c.splice(from, 1)[0]); return c; };

/** Keeps unsaved work on this device, and warns before closing the tab. */
export function useDraft<T>(key: string, saved: T | undefined) {
  const k = `prasiddha-draft:${key}`;
  const [value, setValue] = useState<T | undefined>(undefined);
  const [recover, setRecover] = useState<T | null>(null);
  const base = saved === undefined ? undefined : JSON.stringify(saved);
  useEffect(() => {
    if (base === undefined) return;
    setValue(JSON.parse(base));
    try { const old = localStorage.getItem(k); setRecover(old && old !== base ? JSON.parse(old) : null); } catch { /* storage blocked */ }
  }, [k, base]);
  const dirty = value !== undefined && base !== undefined && JSON.stringify(value) !== base;
  const update = (v: T) => { setValue(v); try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full */ } };
  const clear = () => { setRecover(null); try { localStorage.removeItem(k); } catch { /* storage blocked */ } };
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, [dirty]);
  // Old text comes back, but the version stamp and publish state stay as they are now, so it can be saved.
  const bringBack = () => {
    const now = value as Record<string, unknown>;
    const keep = Object.fromEntries(['updated_at', 'status', 'sort_order'].filter((f) => f in now).map((f) => [f, now[f]]));
    update({ ...recover, ...keep } as T);
    setRecover(null);
  };
  const banner = recover && !dirty ? (
    <div className="a-card border-amber-400 bg-amber-50 p-4 mb-5 flex flex-wrap items-center gap-3 text-sm">
      <span className="flex-1 min-w-[200px]">You have unsaved changes from last time on this device.</span>
      <button type="button" className="a-btn" onClick={bringBack}>Bring them back</button>
      <button type="button" className="a-btn" onClick={clear}>Discard</button>
    </div>
  ) : null;
  return { value, update, dirty, clear, banner };
}
