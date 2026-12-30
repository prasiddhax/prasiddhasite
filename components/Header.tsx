import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useContent } from '../lib/content';
import ThemeSwitch from './ThemeSwitch';
import { isHomePath, safeUrl } from '../lib/links';

export const ExternalLink: React.FC<{ url: string; className?: string; children: React.ReactNode }> = ({ url, className, children }) => {
  const href = safeUrl(url);
  if (!href) return null;
  return <a href={href} className={className} {...(/^https?:/i.test(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{children}</a>;
};

const NAV = [
  { id: 'about', label: 'About', to: '/about' },
  { id: 'works', label: 'Works', to: '/works' },
  { id: 'contact', label: 'Contact', to: '/contact' },
  { id: 'archive', label: 'Archive', to: '/archive' },
];

const Header: React.FC<{ activeSection: string }> = ({ activeSection }) => {
  const { settings, projects } = useContent();
  const nav = NAV.filter((n) => n.id !== 'works' || projects.length > 0);
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const isActive = (id: string) => (id === 'archive' ? location.pathname.startsWith('/archive') : isHomePath(location.pathname) && activeSection === id);

  useEffect(() => setOpen(false), [location]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <>
      <nav className="fixed top-0 inset-x-0 z-50 px-5 md:px-12 h-16 md:h-20 flex justify-between items-center gap-2 md:gap-6 bg-page/80 backdrop-blur-md border-b border-line">
        <Link to="/" className="label whitespace-nowrap max-md:tracking-[0.14em] opacity-80 hover:opacity-100 py-3">{settings.footer.name}</Link>

        <div className="hidden md:flex gap-8 lg:gap-12 text-sm font-bold tracking-widest uppercase">
          {nav.map((n) => (
            <Link key={n.id} to={n.to} className={`relative group py-2 hover:text-accent ${isActive(n.id) ? 'text-accent' : ''}`}>
              {n.label}
              <span className={`absolute bottom-0 left-0 h-0.5 bg-marker transition-all duration-300 ${isActive(n.id) ? 'w-full' : 'w-0 group-hover:w-full'}`} />
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-1 md:gap-5">
        <div className="hidden lg:flex gap-4 text-xs font-bold opacity-80">
          {settings.socials.links.map((s) => (
            <ExternalLink key={s.label} url={s.url} className="hover:text-accent py-2">
              <span aria-hidden>{s.short}</span><span className="sr-only">{s.label}</span>
            </ExternalLink>
          ))}
        </div>

        {/* On phones the open menu has its own switch, with names. */}
        <ThemeSwitch className={`max-[359px]:hidden ${open ? 'max-md:hidden' : ''}`} />
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-menu"
          className="md:hidden label h-11 px-2 -mr-2 text-accent">{open ? 'Close' : 'Menu'}</button>
        </div>
      </nav>

      {open && (
        <div id="mobile-menu" className="md:hidden fixed inset-0 z-40 bg-page pt-24 pb-8 px-5 flex flex-col justify-between overflow-y-auto">
          <div className="flex flex-col">
            {nav.map((n) => (
              <Link key={n.id} to={n.to} onClick={() => setOpen(false)}
                className={`font-serif-italic text-5xl py-3 border-b border-line ${isActive(n.id) ? 'text-accent' : ''}`}>{n.label}</Link>
            ))}
          </div>
          <div className="pt-8">
            <p className="label opacity-80 mb-3">Theme</p>
            <ThemeSwitch labels />
          </div>
          <div className="grid grid-cols-2 gap-x-6 pt-6">
            {settings.socials.links.map((s) => (
              <ExternalLink key={s.label} url={s.url} className="label min-h-[44px] flex items-center">{s.label}</ExternalLink>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

export default Header;
