import React, { useMemo } from 'react';
import { ThumbItem, drawThumb } from '../lib/thumb.js';

/** An automatic thumbnail. The title inside is a drawing, so write the title in text next to it for screen readers. */
const Thumb: React.FC<{ item: ThumbItem; share?: boolean; className?: string }> = ({ item, share = false, className = '' }) => {
  const { title, category, year, value } = item;
  const svg = useMemo(() => drawThumb({ title, category, year, value }, { share }), [title, category, year, value, share]);
  return <div className={`thumb ${share ? 'aspect-[762/400]' : 'aspect-[4/5]'} ${className}`} aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />;
};
export default Thumb;
