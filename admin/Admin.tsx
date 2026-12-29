import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { isConnected } from '../lib/content';
import PixelFlower from '../components/PixelFlower';
import { Profile, ROLE_INFO, Role, db, run } from './client';
import { Me, Text, Toasts } from './ui';
import { ArticleEditor, Articles, ProjectEditor, Projects } from './Editors';
import { Website, WebsiteSection } from './Website';
import { Festivals } from './Festivals';
import { Analytics } from './Analytics';
import { OWN } from '../lib/analytics';
import { Account, Activity, Dashboard, Media, Messages, People, Subscribers } from './Pages';

const STAFF: Role[] = ['admin', 'editor'];
const NAV: { to: string; label: string; roles?: Role[]; end?: boolean }[] = [
  { to: '/admin', label: 'Home', end: true },
  { to: '/admin/analytics', label: 'Analytics', roles: STAFF },
  { to: '/admin/articles', label: 'Articles' },
  { to: '/admin/portfolio', label: 'Portfolio', roles: STAFF },
  { to: '/admin/website', label: 'Website', roles: STAFF },
  { to: '/admin/festivals', label: 'Festivals', roles: STAFF },
  { to: '/admin/media', label: 'Media' },
  { to: '/admin/messages', label: 'Messages', roles: STAFF },
  { to: '/admin/newsletter', label: 'Newsletter', roles: ['admin'] },
  { to: '/admin/people', label: 'People', roles: ['admin'] },
  { to: '/admin/activity', label: 'Activity', roles: ['admin'] },
];

const Logo = () => (
  <span className="font-serif-italic text-2xl leading-none flex items-end" aria-label="prasiddha"><span aria-hidden>pras</span><PixelFlower isSpecial className="w-2 h-6 mx-0.5" /><span aria-hidden>ddha</span></span>
);

const Shell: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <main className="min-h-screen flex items-center justify-center p-4"><div className="a-card w-full max-w-sm p-6 md:p-8"><div className="mb-6"><Logo /></div><h1 className="text-xl font-semibold mb-5">{title}</h1>{children}</div></main>
);
const Note: React.FC<{ error?: string; ok?: string }> = ({ error, ok }) => (error ? <p role="alert" className="text-sm text-red-700">{error}</p> : ok ? <p role="status" className="text-sm text-green-800">{ok}</p> : null);

const SignIn: React.FC = () => {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [forgot, setForgot] = useState(false); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [ok, setOk] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(''); setOk('');
    if (forgot) {
      const { error: err } = await db.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/admin/reset` });
      if (err) setError(err.message); else setOk('If that email has an account, a reset link is on its way.');
    } else {
      const { error: err } = await db.auth.signInWithPassword({ email: email.trim(), password: pw });
      if (err) setError(/invalid login/i.test(err.message) ? 'Wrong email or password.' : /fetch/i.test(err.message) ? 'No connection. Please try again.' : err.message);
    }
    setBusy(false);
  };
  return (
    <Shell title={forgot ? 'Reset password' : 'Sign in'}>
      <form onSubmit={submit} className="space-y-4">
        <Text label="Email" type="email" required autoComplete="username" value={email} onChange={setEmail} />
        {!forgot && <Text label="Password" type="password" required autoComplete="current-password" value={pw} onChange={setPw} />}
        <Note error={error} ok={ok} />
        <button className="a-btn a-primary w-full" disabled={busy}>{busy ? 'Please wait…' : forgot ? 'Send reset link' : 'Sign in'}</button>
        <button type="button" className="text-sm text-[#0044CC] hover:underline py-2" onClick={() => { setForgot(!forgot); setError(''); setOk(''); }}>{forgot ? 'Back to sign in' : 'Forgot password?'}</button>
      </form>
    </Shell>
  );
};

const Join: React.FC = () => {
  const [q] = useSearchParams(); const nav = useNavigate();
  const [email] = useState(q.get('email') ?? ''); const [code] = useState(q.get('code') ?? '');
  const [name, setName] = useState(''); const [pw, setPw] = useState('');
  const [error, setError] = useState(''); const [ok, setOk] = useState(''); const [busy, setBusy] = useState(false);
  if (!email || !code) return <Shell title="Invite needed"><p className="text-sm mb-4">Please open the full invite link you were sent.</p><Link className="a-btn" to="/admin">Sign in</Link></Shell>;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (pw.length < 10) return setError('Please use at least 10 characters.');
    setBusy(true);
    const { data, error: err } = await db.auth.signUp({ email, password: pw, options: { data: { name: name.trim(), invite_code: code }, emailRedirectTo: `${location.origin}/admin` } });
    setBusy(false);
    if (err) return setError(/database error/i.test(err.message) ? 'This invite has expired or was already used. Ask for a new one.' : /already/i.test(err.message) ? 'This email already has an account. Please sign in.' : err.message);
    if (data.session) nav('/admin', { replace: true }); else setOk('Almost done. Open the confirmation email we sent you, then sign in.');
  };
  return (
    <Shell title="Create your account">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-neutral-600 break-all">For {email}</p>
        <Text label="Your name" required autoComplete="name" value={name} onChange={setName} />
        <Text label="Choose a password" type="password" required autoComplete="new-password" hint="At least 10 characters" value={pw} onChange={setPw} />
        <Note error={error} ok={ok} /><button className="a-btn a-primary w-full" disabled={busy || !!ok}>{busy ? 'Please wait…' : 'Create account'}</button>
      </form>
    </Shell>
  );
};

const Reset: React.FC<{ signedIn: boolean }> = ({ signedIn }) => {
  const nav = useNavigate(); const [pw, setPw] = useState(''); const [error, setError] = useState('');
  if (!signedIn) return <Shell title="Link expired"><p className="text-sm mb-4">Please ask for a new reset link.</p><Link className="a-btn" to="/admin">Back to sign in</Link></Shell>;
  return (
    <Shell title="Choose a new password">
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (pw.length < 10) return setError('Please use at least 10 characters.'); const { error: err } = await db.auth.updateUser({ password: pw }); if (err) setError(err.message); else nav('/admin', { replace: true }); }}>
        <Text label="New password" type="password" required autoComplete="new-password" hint="At least 10 characters" value={pw} onChange={setPw} /><Note error={error} /><button className="a-btn a-primary w-full">Save password</button>
      </form>
    </Shell>
  );
};

const Panel: React.FC<{ me: Profile; refresh: () => void }> = ({ me, refresh }) => {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  // Visits from a browser that uses the admin are not counted, unless switched on in Analytics.
  useEffect(() => { try { if (localStorage.getItem(OWN) === null) localStorage.setItem(OWN, '1'); } catch { /* storage blocked */ } }, []);
  const allowed = (r?: Role[]) => !r || r.includes(me.role);
  const only = (roles: Role[], el: React.ReactElement) => (roles.includes(me.role) ? el : <Navigate to="/admin" replace />);
  return (
    <Me.Provider value={me}>
      <div className="md:flex min-h-screen">
        <header className="md:hidden sticky top-0 z-40 h-14 px-4 flex items-center justify-between bg-white border-b border-neutral-200"><Link to="/admin"><Logo /></Link><button type="button" className="a-btn" aria-expanded={open} aria-controls="admin-nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button></header>
        <aside id="admin-nav" className={`${open ? 'flex' : 'hidden'} md:flex flex-col fixed md:sticky inset-x-0 top-14 bottom-0 md:top-0 z-30 md:h-screen md:w-56 shrink-0 bg-white md:border-r border-neutral-200 p-4 overflow-y-auto`}>
          <Link to="/admin" className="hidden md:block mb-7 mt-1 px-3"><Logo /></Link>
          <nav className="flex-1">{NAV.filter((n) => allowed(n.roles)).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `flex items-center min-h-[46px] md:min-h-[38px] px-3 rounded-md text-base md:text-sm ${isActive ? 'bg-[#0044CC] text-white font-medium' : 'hover:bg-neutral-100'}`}>{n.label}</NavLink>
          ))}</nav>
          <div className="border-t border-neutral-200 pt-3 mt-3 text-sm">
            <NavLink to="/admin/account" className="block px-3 py-2 rounded-md hover:bg-neutral-100"><span className="block font-medium truncate">{me.name || me.email}</span><span className="text-xs text-neutral-600">{ROLE_INFO[me.role].label} · My account</span></NavLink>
            <a href="/" target="_blank" rel="noopener" className="flex items-center min-h-[44px] md:min-h-[36px] px-3 rounded-md hover:bg-neutral-100">View website ↗</a>
            <button type="button" onClick={() => db.auth.signOut({ scope: 'local' })} className="w-full text-left min-h-[44px] md:min-h-[36px] px-3 rounded-md hover:bg-neutral-100">Sign out</button>
          </div>
        </aside>
        <main className="flex-1 min-w-0 px-4 md:px-10 pt-6 md:pt-10 max-w-5xl pb-px">
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="articles" element={<Articles />} /><Route path="articles/:id" element={<ArticleEditor key={pathname} />} />
            <Route path="portfolio" element={only(STAFF, <Projects />)} /><Route path="portfolio/:id" element={only(STAFF, <ProjectEditor key={pathname} />)} />
            <Route path="website" element={only(STAFF, <Website />)} /><Route path="website/:key" element={only(STAFF, <WebsiteSection key={pathname} />)} />
            <Route path="analytics" element={only(STAFF, <Analytics />)} />
            <Route path="festivals" element={only(STAFF, <Festivals />)} />
            <Route path="media" element={<Media />} />
            <Route path="messages" element={only(STAFF, <Messages />)} />
            <Route path="newsletter" element={only(['admin'], <Subscribers />)} />
            <Route path="people" element={only(['admin'], <People />)} />
            <Route path="activity" element={only(['admin'], <Activity />)} />
            <Route path="account" element={<Account refresh={refresh} />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
          <div className="h-10" />
        </main>
      </div>
    </Me.Provider>
  );
};

const Admin: React.FC = () => {
  const { pathname } = useLocation();
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [me, setMe] = useState<Profile | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    document.body.classList.add('is-admin');
    document.title = 'Admin — Prasiddha';
    const { data } = db.auth.onAuthStateChange((_e, s) => setUserId(s?.user.id ?? null));
    return () => { document.body.classList.remove('is-admin'); data.subscription.unsubscribe(); };
  }, []);

  const loadMe = useCallback(async () => {
    if (!userId) return setMe(null);
    try {
      const p = await run(db.from('profiles').select('*').eq('id', userId).maybeSingle()) as Profile | null;
      setProblem(!p ? 'This account has no access.' : !p.active ? 'Your access is paused. Please ask an admin.' : '');
      setMe(p?.active ? p : null);
    } catch (e) { setProblem((e as Error).message); }
  }, [userId]);
  useEffect(() => { setProblem(''); loadMe(); }, [loadMe]);

  if (!isConnected) return <Shell title="Not connected yet"><p className="text-sm">The database keys are missing. Follow ADMIN-SETUP.md in the project, then redeploy.</p></Shell>;
  if (userId === undefined) return <div className="min-h-screen" />;
  if (pathname === '/admin/reset') return <Reset signedIn={!!userId} />;
  if (!userId) return pathname === '/admin/join' ? <Join /> : <SignIn />;
  if (problem) return <Shell title="Can’t open the admin"><p className="text-sm mb-4">{problem}</p><div className="flex gap-2"><button className="a-btn" onClick={loadMe}>Try again</button><button className="a-btn" onClick={() => db.auth.signOut({ scope: 'local' })}>Sign out</button></div></Shell>;
  if (!me) return <div className="min-h-screen" />;
  return <Toasts><Panel me={me} refresh={loadMe} /></Toasts>;
};

export default Admin;
