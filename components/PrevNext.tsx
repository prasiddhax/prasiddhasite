import React from 'react';
import { Link } from 'react-router-dom';
import { reveal } from '../lib/reveal';

type Item = { slug: string; title: string };

/** "Previous" and "Next" links at the end of a project or article. After the last one it starts again. */
const PrevNext: React.FC<{ items: Item[]; slug: string; base: string; what: string }> = ({ items, slug, base, what }) => {
  const i = items.findIndex((x) => x.slug === slug);
  if (i < 0 || items.length < 2) return null;
  const next = items[(i + 1) % items.length];
  const prev = items[(i - 1 + items.length) % items.length];
  const link = (to: Item, label: string, side = '') => (
    <Link ref={reveal} to={`${base}/${to.slug}`} className={`group min-w-0 ${side}`}>
      <span className="label opacity-70 block mb-2">{label} {what}</span>
      <span className="font-serif-italic text-3xl md:text-5xl md:leading-tight group-hover:text-accent break-words">{to.title}</span>
    </Link>
  );
  return (
    <nav className="border-t border-line pt-8 md:pt-16 mt-16 md:mt-28 grid grid-cols-1 sm:grid-cols-2 gap-8" aria-label={`More ${what}s`}>
      {prev !== next && link(prev, 'Previous')}
      {link(next, 'Next', 'sm:text-right sm:col-start-2')}
    </nav>
  );
};

export default PrevNext;
