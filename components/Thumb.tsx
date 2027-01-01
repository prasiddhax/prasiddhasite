import React, { useMemo, useSyncExternalStore } from 'react';
import { ThumbItem, drawThumb } from '../lib/thumb.js';

const phone = typeof window === 'undefined' ? null : window.matchMedia('(max-width: 639px)');
const watch = (change: () => void) => { phone?.addEventListener('change', change); return () => phone?.removeEventListener('change', change); };
const isPhone = () => !!phone?.matches;

/** An automatic thumbnail. The title inside is a drawing, so write the title in text next to it for screen readers.
 *  `card` is for the lists on the website: a short, wide picture on phones, so more than one fits on the screen. */
const Thumb: React.FC<{ item: ThumbItem; share?: boolean; card?: boolean; className?: string }> = ({ item, share = false, card = false, className = '' }) => {
  const { title, category, year, value } = item;
  const wide = useSyncExternalStore(watch, isPhone, () => false) && card;
  const svg = useMemo(() => drawThumb({ title, category, year, value }, { share, wide }), [title, category, year, value, share, wide]);
  return <div className={`thumb ${share ? 'aspect-[762/400]' : card ? 'aspect-[10/7] sm:aspect-[4/5]' : 'aspect-[4/5]'} ${className}`} aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />;
};
export default Thumb;
