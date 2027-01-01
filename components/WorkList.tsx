import React, { useLayoutEffect, useRef, useState } from 'react';
import { Project } from '../types';
import { calm } from '../lib/reveal';
import WorkCard from './WorkCard';

// Where the row was left, so coming back from a project lands on the same card.
let left = { filter: '', x: 0 };

/** The projects: a grid, and on phones one row you swipe sideways. */
const WorkList: React.FC<{ projects: Project[]; filter: string }> = ({ projects, filter }) => {
  const row = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const count = projects.length;

  const step = () => {
    const [a, b] = row.current?.children ?? [];
    return a && b ? (b as HTMLElement).offsetLeft - (a as HTMLElement).offsetLeft : 1;
  };
  const read = () => {
    const el = row.current;
    if (!el) return;
    left = { filter, x: el.scrollLeft };
    if (el.scrollWidth <= el.clientWidth) return setAt(0);
    setAt(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 ? count - 1 : Math.min(count - 1, Math.round(el.scrollLeft / step())));
  };
  useLayoutEffect(() => {
    if (row.current) row.current.scrollLeft = left.filter === filter ? left.x : 0;
    read();
  }, [filter, count]);
  const go = (to: number) => row.current?.scrollTo({ left: to * step(), behavior: calm() ? 'auto' : 'smooth' });

  const arrow = 'w-11 h-11 border border-ink/25 flex items-center justify-center font-bold disabled:opacity-30';
  return (
    <>
      <div ref={row} onScroll={read}
        className="swipe no-scrollbar relative flex gap-4 overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-px-5 -mx-5 px-5 sm:mx-0 sm:px-0 sm:grid sm:overflow-visible sm:grid-cols-2 lg:grid-cols-3 sm:gap-5 md:gap-12">
        {projects.map((p) => <WorkCard key={p.slug} project={p} />)}
      </div>
      {count > 1 && (
        <div className="sm:hidden flex items-center gap-3 mt-5">
          <button type="button" className={arrow} aria-label="Previous project" disabled={at === 0} onClick={() => go(at - 1)}>←</button>
          <button type="button" className={arrow} aria-label="Next project" disabled={at === count - 1} onClick={() => go(at + 1)}>→</button>
          <p className="text-xs font-bold tracking-widest tabular-nums shrink-0" aria-live="polite"><span className="sr-only">Project </span>{at + 1} / {count}</p>
          <span className="flex-1 h-0.5 bg-ink/15 overflow-hidden" aria-hidden>
            <span className="block h-full bg-accent transition-transform duration-300" style={{ width: `${100 / count}%`, transform: `translateX(${at * 100}%)` }} />
          </span>
        </div>
      )}
    </>
  );
};
export default WorkList;
