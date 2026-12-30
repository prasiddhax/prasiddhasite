import React, { useEffect, useMemo, useState } from 'react';
import { useContent, usePageTitle } from '../lib/content';
import { safeUrl } from '../lib/links';
import { draw, reveal, wipe } from '../lib/reveal';
import { ExternalLink } from './Header';
import { RichText } from './RichText';
import { festivalFor } from '../lib/festivals';
import { NamePiece } from './FestivalPiece';
import PixelFlower from './PixelFlower';
import WorkCard from './WorkCard';
import ContactForm from './ContactForm';

const kathmanduTime = () => new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kathmandu' }).format(new Date());

const LocalTime = () => {
  const [time, setTime] = useState(kathmanduTime);
  useEffect(() => { const t = setInterval(() => setTime(kathmanduTime()), 30000); return () => clearInterval(t); }, []);
  return <>{time}</>;
};

const HomeView: React.FC = () => {
  const { settings, projects } = useContent();
  const { hero, about, journey, works, marquee, contact, socials, cv } = settings;
  const festival = festivalFor(settings.festivals);
  const [category, setCategory] = useState('');
  const categories = useMemo(() => [...new Set(projects.map((p) => p.category).filter(Boolean))], [projects]);
  const shown = category ? projects.filter((p) => p.category === category) : projects;
  usePageTitle();

  return (
    <div className="relative z-10">
      <section id="home" className="min-h-[100svh] flex flex-col items-center justify-center relative px-5 overflow-hidden">
        <div className="flex flex-col">
          <p className="label tracking-[0.3em] animate-fade-in [animation-delay:0.5s] mb-3 md:mb-0">{hero.topLabel}</p>
          <h1 aria-label={`${hero.left}i${hero.right}`} className="font-serif-italic text-name text-[21vw] md:text-[16vw] leading-none tracking-tighter flex items-end select-none">
            <span aria-hidden>{hero.left}</span>
            <NamePiece festival={festival} />
            <span aria-hidden>{hero.right}</span>
          </h1>
          <p className="label tracking-[0.3em] animate-fade-in [animation-delay:0.9s] self-end mt-4 md:mt-2">{hero.bottomLabel}</p>
        </div>
        <div className="absolute bottom-10 animate-bounce opacity-70 text-xs tracking-widest flex flex-col items-center gap-2 text-center">
          <span className="block w-px h-10 bg-ink/40" aria-hidden />
          {festival ? <span className="font-bold uppercase">{festival.wish}</span> : <span aria-hidden>SCROLL TO EXPLORE</span>}
        </div>
      </section>

      <section id="about" className="scroll-mt-16 py-16 md:py-36 px-5 md:px-24 max-w-7xl mx-auto border-t border-line">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 min-w-0 w-full max-w-md lg:max-w-none">
            <div ref={wipe} className="aspect-square sm:aspect-[4/5] bg-card border border-line p-3 md:p-4 relative overflow-hidden group">
              <img src={safeUrl(about.photo)} alt="Portrait of Prasiddha" className="w-full h-full object-cover grayscale brightness-110 contrast-125 transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute -bottom-3 -right-2 w-16 h-20 md:w-20 md:h-24 animate-float opacity-90" aria-hidden>
                <PixelFlower colorPrimary="#FFD700" colorSecondary="#8B4513" stemHeight={12} className="w-full h-full" />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap justify-between items-center gap-x-4 text-xs font-bold">
              <span className="opacity-70 leading-relaxed">{about.coordinates}<br />{about.place}</span>
              {cv.show && <a href="/prasiddha-sharma-cv.pdf" className="label text-accent underline underline-offset-4 hover:text-ink py-3">Download CV</a>}
            </div>
          </div>
          <div className="lg:col-span-7 min-w-0">
            <h2 ref={reveal} className="font-serif-italic text-6xl md:text-8xl leading-none mb-7 md:mb-10">{about.heading}</h2>
            <p ref={reveal} className="text-base md:text-lg leading-relaxed opacity-95 max-w-2xl whitespace-pre-line"><RichText text={about.body} /></p>
            <div className="mt-10 grid grid-cols-2 sm:grid-cols-3 gap-8 border-t border-line pt-8">
              {about.columns.map((c, i) => (
                <div key={i} ref={reveal}>
                  <h3 className="label text-accent mb-3">{c.title}</h3>
                  <ul className="space-y-2 text-xs md:text-sm opacity-90">{c.items.split('\n').filter(Boolean).map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto mt-20 md:mt-40">
          <h2 ref={reveal} className="font-serif-italic text-4xl md:text-5xl mb-10 md:mb-20 md:text-center">{journey.heading}</h2>
          <ol className="relative space-y-10 md:space-y-16">
            <div ref={draw} className="absolute left-[5px] md:left-1/2 md:-translate-x-1/2 top-2 bottom-2 timeline-line opacity-30" aria-hidden />
            {journey.items.map((item, i) => (
              <li key={i} ref={reveal} className={`relative pl-8 md:pl-0 md:w-1/2 ${i % 2 ? 'md:ml-auto md:pl-12' : 'md:pr-12 md:text-right'}`}>
                <span className={`absolute left-0 top-1 w-3 h-3 bg-marker ${i % 2 ? 'md:-left-[6px]' : 'md:left-auto md:-right-[6px]'}`} aria-hidden />
                <span className="label text-accent">{item.year}</span>
                <h3 className="text-xl font-bold mt-2 tracking-tight">
                  {safeUrl(item.link) ? <ExternalLink url={item.link} className="hover:text-accent">{item.title} ↗</ExternalLink> : item.title}
                </h3>
                <p className="text-sm opacity-80 mt-2 leading-relaxed">{item.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {projects.length > 0 && <section id="works" className="scroll-mt-16 pt-16 md:pt-36 pb-4 px-5 md:px-12 max-w-[1440px] mx-auto border-t border-line">
        <header className="mb-8 md:mb-16">
          <h2 ref={reveal} className="font-serif-italic text-[13vw] md:text-[8vw] leading-none mb-4">{works.heading}</h2>
          <p ref={reveal} className="label opacity-70 flex items-center gap-4"><span className="h-px w-10 md:w-20 bg-ink shrink-0" />{works.note}</p>
          {categories.length > 1 && (
            <div className="flex gap-2 mt-8 overflow-x-auto no-scrollbar -mx-5 px-5 md:mx-0 md:px-0 md:flex-wrap" role="group" aria-label="Filter works">
              {['', ...categories].map((c) => (
                <button key={c} type="button" onClick={() => setCategory(c)} aria-pressed={category === c}
                  className={`shrink-0 min-h-[44px] px-4 text-xs font-bold uppercase tracking-wider border ${category === c ? 'bg-button border-button text-onbutton' : 'border-ink/25 hover:border-accent'}`}>{c || 'All'}</button>
              ))}
            </div>
          )}
        </header>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-12">
          {shown.map((p) => <WorkCard key={p.slug} project={p} />)}
        </div>
      </section>}

      {marquee.phrases.length > 0 && (
        <div className="overflow-hidden border-y border-line py-5 my-14 md:my-20" aria-hidden>
          <div className="flex w-max text-xs font-bold tracking-[0.4em] opacity-70 uppercase animate-marquee">
            {[0, 1, 2, 3].map((n) => marquee.phrases.map((t, i) => <span key={`${n}-${i}`} className="whitespace-nowrap pr-10">{t}<span className="pl-10">✦</span></span>))}
          </div>
        </div>
      )}

      <section id="contact" className="scroll-mt-16 pt-6 md:pt-24 pb-20 px-5 md:px-24 max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-20">
        <div className="lg:col-span-4 min-w-0">
          <h2 ref={reveal} className="font-serif-italic text-6xl lg:text-[6vw] leading-none mb-6 md:mb-8">{contact.heading}<span className="text-accent">.</span></h2>
          <p ref={reveal} className="text-base md:text-lg opacity-90 leading-relaxed max-w-md whitespace-pre-line"><RichText text={contact.body} /></p>
          <div ref={reveal} className="flex flex-col gap-4 border-t border-line pt-6 mt-6">
            <p className="label flex items-center gap-3">
              <span className={`w-3 h-3 rounded-full ${contact.available ? 'bg-green-400 animate-pulse' : 'bg-orange-400'}`} />Status: {contact.statusText}
            </p>
            <p><span className="label opacity-70 block mb-1">Local time</span><span className="text-lg md:text-xl font-bold">KATHMANDU <LocalTime /></span></p>
          </div>
          <div ref={reveal} className="flex flex-wrap gap-x-6 pt-5">
            {socials.links.map((s) => (
              <ExternalLink key={s.label} url={s.url} className="min-h-[44px] inline-flex items-center text-sm font-bold uppercase tracking-wider underline underline-offset-8 decoration-ink/30 hover:decoration-accent hover:text-accent">{s.label}</ExternalLink>
            ))}
          </div>
        </div>
        <div ref={reveal} className="lg:col-span-8 min-w-0"><ContactForm /></div>
      </section>
    </div>
  );
};

export default HomeView;
