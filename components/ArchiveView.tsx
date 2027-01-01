import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, yearOf, isConnected, useContent, usePageTitle } from '../lib/content';
import { trackEvent } from '../lib/analytics';
import { safeUrl } from '../lib/links';
import { reveal } from '../lib/reveal';
import { readThumb } from '../lib/thumb.js';
import { Post } from '../types';
import { FloatingPixelIcon } from './PixelArt';
import Thumb from './Thumb';

const PER_PAGE = 6;

const Newsletter: React.FC<{ text: string }> = ({ text }) => {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('busy'); setError('');
    try {
      await api('rpc/subscribe', { method: 'POST', body: JSON.stringify({ p_email: email }) });
      setState('done');
      trackEvent('newsletter');
    } catch (err) { setState('idle'); setError(err instanceof TypeError ? 'Please check your connection and try again.' : (err as Error).message); }
  };
  return (
    <div className="p-5 bg-card border border-line relative overflow-hidden">
      <h2 className="label opacity-80 mb-2">Newsletter</h2>
      <p className="text-sm font-bold leading-relaxed mb-4">{text}</p>
      {state === 'done' ? <p role="status" className="text-sm text-accent font-bold">✓ Thanks for subscribing!</p> : (
        <form onSubmit={submit} className="relative z-10">
          <input type="email" required maxLength={200} aria-label="Email address" autoComplete="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-tile border border-line px-3 min-h-[44px] text-base lg:text-sm placeholder:text-ink/60 mb-2 rounded-none" />
          <button disabled={state === 'busy'} className="w-full min-h-[44px] bg-ink text-page font-bold text-xs hover:bg-button hover:text-onbutton uppercase tracking-widest disabled:opacity-60">Subscribe</button>
          {error && <p role="alert" className="text-xs mt-2 text-accent">{error}</p>}
        </form>
      )}
      <div className="absolute -right-3 -bottom-3 w-12 h-12 opacity-20" aria-hidden><FloatingPixelIcon /></div>
    </div>
  );
};

const ArticleCard: React.FC<{ post: Post }> = ({ post }) => {
  const own = safeUrl(readThumb(post.cover_url).url);
  return (
    <Link ref={reveal} to={`/archive/${post.slug}`} className="grid grid-cols-1 sm:grid-cols-12 gap-5 md:gap-8 group border-b border-line pb-10 md:pb-14 last:border-b-0">
      <div className="sm:col-span-5 lg:col-span-4 self-start relative overflow-hidden bg-tile border border-line">
        {own
          ? <img src={own} alt="" loading="lazy" className="w-full aspect-[10/7] sm:aspect-[4/5] object-cover transition-transform duration-700 group-hover:scale-105" />
          : <Thumb card item={{ title: post.title, category: post.category, year: yearOf(post.published_at), value: post.cover_url }} className="transition-transform duration-700 group-hover:scale-105" />}
      </div>
      <div className="sm:col-span-7 lg:col-span-8 min-w-0 flex flex-col justify-center">
        <div className="flex flex-wrap items-center gap-3 mb-3 text-xs font-bold uppercase tracking-wider">
          {post.category && <span className="bg-ink/10 px-2 py-1">{post.category}</span>}
          <span className="opacity-80">{formatDate(post.published_at)}</span>
        </div>
        <h2 className={own ? 'font-serif-italic text-3xl md:text-5xl mb-3 md:mb-5 group-hover:text-accent transition-colors leading-tight break-words' : 'sr-only'}>{post.title}</h2>
        <p className="text-sm md:text-base leading-relaxed opacity-85 mb-4 md:mb-6 max-w-xl">{post.description}</p>
        <span className="label underline underline-offset-8 decoration-accent/60 group-hover:text-accent">Read article →</span>
      </div>
    </Link>
  );
};

const ArchiveView: React.FC = () => {
  const { posts, settings } = useContent();
  const { archive } = settings;
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  usePageTitle('Archive');

  const categories = useMemo(() => {
    const m = new Map<string, number>();
    posts.forEach((p) => p.category && m.set(p.category, (m.get(p.category) ?? 0) + 1));
    return [['', posts.length] as const, ...m];
  }, [posts]);
  const filtered = category ? posts.filter((p) => p.category === category) : posts;
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const go = (n: number) => { setPage(n); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <main className="relative z-10 pt-24 md:pt-32 pb-20 md:pb-40 px-5 md:px-12 max-w-7xl mx-auto">
      <header className="mb-8 md:mb-16">
        <h1 ref={reveal} className="font-serif-italic text-7xl md:text-[8vw] leading-none mb-4">{archive.heading}</h1>
        <p ref={reveal} className="label opacity-80 flex flex-wrap items-center gap-x-4 gap-y-1"><span>{archive.left}</span><span className="h-px w-8 md:w-20 bg-ink" /><span>{archive.right}</span></p>
      </header>

      <div className="flex flex-col lg:flex-row-reverse lg:justify-end gap-10 lg:gap-20">
        <div className="flex-1 min-w-0">
          <div className="lg:hidden flex gap-2 mb-8 overflow-x-auto no-scrollbar -mx-5 px-5 md:mx-0 md:px-0" role="group" aria-label="Filter articles">
            {categories.map(([name, n]) => (
              <button key={name} type="button" aria-pressed={category === name} onClick={() => { setCategory(name); setPage(1); }}
                className={`shrink-0 min-h-[44px] px-4 text-xs font-bold uppercase tracking-wider border ${category === name ? 'bg-button border-button text-onbutton' : 'border-ink/25'}`}>{name || 'All'} {n}</button>
            ))}
          </div>
          {filtered.length === 0
            ? <p className="py-16 opacity-80">No articles here yet.</p>
            : <div className="space-y-10 md:space-y-14">{filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE).map((p) => <ArticleCard key={p.slug} post={p} />)}</div>}
          {pages > 1 && (
            <nav className="flex items-center justify-between sm:justify-start gap-6 pt-6 label" aria-label="Pages">
              <button type="button" onClick={() => go(current - 1)} disabled={current === 1} className="min-h-[44px] disabled:opacity-40">← Prev</button>
              <span>{current} / {pages}</span>
              <button type="button" onClick={() => go(current + 1)} disabled={current === pages} className="min-h-[44px] disabled:opacity-40">Next →</button>
            </nav>
          )}
        </div>

        <aside ref={reveal} className="lg:w-64 shrink-0 space-y-12">
          <div className="hidden lg:block">
            <h2 className="label opacity-80 mb-5 flex items-center gap-2"><span className="w-2 h-2 bg-marker" />Categories</h2>
            <ul className="text-sm font-bold">
              {categories.map(([name, n]) => (
                <li key={name}><button type="button" aria-pressed={category === name} onClick={() => { setCategory(name); setPage(1); }}
                  className={`flex justify-between w-full py-2 uppercase text-left hover:text-accent ${category === name ? 'text-accent' : ''}`}><span>{name || 'All'}</span><span className="opacity-90">{String(n).padStart(2, '0')}</span></button></li>
              ))}
            </ul>
          </div>
          <div className="hidden lg:block">
            <h2 className="label opacity-80 mb-5 flex items-center gap-2"><span className="w-2 h-2 bg-red-500" />Recent posts</h2>
            <div className="space-y-5">
              {posts.slice(0, 3).map((p) => (
                <Link key={p.slug} to={`/archive/${p.slug}`} className="block hover:text-accent">
                  <span className="text-xs opacity-70 block mb-1">{formatDate(p.published_at)}</span><span className="text-sm font-bold leading-relaxed">{p.title}</span>
                </Link>
              ))}
            </div>
          </div>
          {isConnected && archive.showNewsletter && <Newsletter text={archive.newsletter} />}
        </aside>
      </div>
    </main>
  );
};

export default ArchiveView;
