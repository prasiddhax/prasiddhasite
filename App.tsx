import React, { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { ContentProvider, useContent } from './lib/content';
import Intro from './components/Intro';
import Header from './components/Header';
import HomeView from './components/HomeView';
import ProjectView from './components/ProjectView';
import ArchiveView from './components/ArchiveView';
import ArticleView from './components/ArticleView';
import PrivacyPolicy from './components/PrivacyPolicy';
import NotFound from './components/NotFound';
import { useTheme } from './lib/theme';
import { isHomePath } from './lib/links';
import { trackView } from './lib/analytics';
import { samePage, Tiles, usePageTransition } from './components/PageTransition';
import { festivalFor } from './lib/festivals';
import FestivalSky from './components/FestivalSky';
import PixelFlower from './components/PixelFlower';

const Footer = () => {
  const { settings } = useContent();
  const theme = useTheme();
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/website-carbon-badges@1.1.3/b.min.js';
    script.defer = true;
    document.body.appendChild(script);
    return () => { script.remove(); };
  }, []);
  return (
    <footer className="relative z-10 px-5 pt-10 pb-24 md:py-12 flex flex-col items-center gap-2 text-center text-xs font-bold tracking-wider border-t border-line">
      <p className="uppercase leading-relaxed">
        {settings.footer.name} — {new Date().getFullYear()}
        <br />
        Maintained by{' '}
        <a href="https://www.griffitystudios.com" target="_blank" rel="noopener noreferrer" className="text-griffity hover:text-ink">GriffityStudios</a>
      </p>
      <p className="uppercase opacity-90">All rights reserved • <Link to="/privacypolicy" className="underline underline-offset-4 hover:text-accent inline-block py-3">Privacy policy</Link></p>
      <div id="wcb" className={`carbonbadge ${theme === 'light' ? '' : 'wcb-d'}`} />
    </footer>
  );
};

const BackToTop = () => {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 900);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  if (!show) return null;
  return (
    <button type="button" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="fixed bottom-5 right-5 md:right-10 z-30 w-11 h-11 bg-page border border-ink/40 hover:border-accent hover:text-accent font-bold">↑</button>
  );
};

const FLOWERS = [
  { style: { top: '15%', left: '10%' }, size: 'w-8 h-8', speed: 1, color: '#FF3333' },
  { style: { top: '8%', left: '25%' }, size: 'w-6 h-6', speed: 0.6, color: '#FFD700', secondary: '#8B4513' },
  { style: { top: '20%', right: '15%' }, size: 'w-10 h-10', speed: 1.4, color: '#FF3333', stem: 8 },
  { style: { bottom: '20%', left: '8%' }, size: 'w-7 h-7', speed: 0.8, color: '#FFD700', secondary: '#8B4513' },
  { style: { bottom: '25%', right: '20%' }, size: 'w-9 h-9', speed: 1.2, color: '#FF3333', stem: 8 },
];

const Background: React.FC<{ home: boolean }> = ({ home }) => {
  const festival = festivalFor(useContent().settings.festivals);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  useEffect(() => {
    if (!window.matchMedia('(hover: hover)').matches) return;
    const move = (e: MouseEvent) => setMouse({ x: (window.innerWidth / 2 - e.clientX) / 60, y: (window.innerHeight / 2 - e.clientY) / 60 });
    window.addEventListener('mousemove', move);
    return () => window.removeEventListener('mousemove', move);
  }, []);
  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none" aria-hidden>
      <div className="absolute inset-0 bg-grid" />
      {festival && home ? <FestivalSky festival={festival} /> : FLOWERS.map((f, i) => (
        <div key={i} className={`absolute ${f.size} opacity-10 md:opacity-20`} style={{ ...f.style, transform: `translate(${mouse.x * f.speed}px, ${mouse.y * f.speed}px)` }}>
          <PixelFlower colorPrimary={f.color} colorSecondary={f.secondary} stemHeight={f.stem} className="w-full h-full animate-float" />
        </div>
      ))}
    </div>
  );
};

/** Highlights the section currently under the middle of the screen. */
const useActiveSection = (pathname: string) => {
  const onHome = isHomePath(pathname);
  const [active, setActive] = useState('home');
  useEffect(() => {
    if (!onHome) return;
    const observer = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: '-50% 0px -50% 0px' });
    ['home', 'about', 'works', 'contact'].forEach((id) => { const el = document.getElementById(id); if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, [onHome]);
  return active;
};

const Site = () => {
  const { shown, phase } = usePageTransition();
  const { pathname, key } = shown;
  const active = useActiveSection(pathname);
  useEffect(() => trackView(pathname), [pathname]);
  const [lastPath, setLastPath] = useState(pathname);
  useEffect(() => {
    const behavior = samePage(lastPath, pathname) && key !== 'default' ? 'smooth' : 'auto';
    setLastPath(pathname);
    const section = isHomePath(pathname) && pathname !== '/' && document.getElementById(pathname.replace(/\//g, ''));
    if (section) {
      section.scrollIntoView({ behavior });
      if (behavior === 'auto') {
        // Fonts can change the page height just after it opens, so line it up once more, unless the visitor has scrolled.
        const y = window.scrollY;
        document.fonts.ready.then(() => { if (Math.abs(window.scrollY - y) < 5) section.scrollIntoView({ behavior }); });
      }
    }
    else if (key !== 'default') window.scrollTo({ top: 0, behavior });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, key]);

  return (
    <div className="min-h-screen relative flex flex-col selection:bg-yellow-400 selection:text-blue-900">
      <Background home={isHomePath(pathname)} />
      <Header activeSection={active} />
      <div className="flex-1">
        <Routes location={shown}>
          <Route path="/:section?" element={isHomePath(pathname) ? <HomeView /> : <NotFound />} />
          <Route path="/project/:slug" element={<ProjectView />} />
          <Route path="/archive" element={<ArchiveView />} />
          <Route path="/archive/:slug" element={<ArticleView />} />
          <Route path="/privacypolicy" element={<PrivacyPolicy />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
      <BackToTop />
      <Footer />
      <Tiles phase={phase} />
    </div>
  );
};

const App: React.FC = () => <><Intro /><ContentProvider><Site /></ContentProvider></>;
export default App;
