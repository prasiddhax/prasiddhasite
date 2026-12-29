import React, { useEffect, useState } from 'react';
import { Location, useLocation } from 'react-router-dom';
import { isHomePath } from '../lib/links';
import { calm } from '../lib/reveal';

const COVER = 380; // ms until every tile is in place. Keep in step with .tile in index.css.
const UNCOVER = 420;

type Phase = 'idle' | 'cover' | 'uncover';
// Home, About, Works and Contact are one page, so moving between them scrolls instead.
export const samePage = (a: string, b: string) => a === b || (isHomePath(a) && isHomePath(b));

/** Holds the old page on screen until the tiles cover it, then swaps in the new one. */
export const usePageTransition = () => {
  const location = useLocation();
  const [shown, setShown] = useState<Location>(location);
  const [phase, setPhase] = useState<Phase>('idle');

  useEffect(() => {
    if (location === shown) return;
    if (samePage(location.pathname, shown.pathname) || calm()) {
      setShown(location);
      setPhase((p) => (p === 'cover' ? 'uncover' : p));
      return;
    }
    setPhase('cover');
    const timer = setTimeout(() => { setShown(location); setPhase('uncover'); }, COVER);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  useEffect(() => {
    if (phase !== 'uncover') return;
    const timer = setTimeout(() => setPhase('idle'), UNCOVER);
    return () => clearTimeout(timer);
  }, [phase]);

  return { shown, phase };
};

/** The pixel tiles that sweep across the screen between pages. */
export const Tiles: React.FC<{ phase: Phase }> = ({ phase }) => {
  if (phase === 'idle') return null;
  const size = Math.max(60, Math.ceil(Math.max(window.innerWidth, window.innerHeight) / 14));
  const cols = Math.ceil(window.innerWidth / size);
  const rows = Math.ceil(window.innerHeight / size);
  return (
    <div className="tiles" data-phase={phase} aria-hidden style={{ gridTemplateColumns: `repeat(${cols}, ${size}px)`, gridAutoRows: size }}>
      {Array.from({ length: cols * rows }, (_, i) => {
        const x = i % cols, y = Math.floor(i / cols);
        const jitter = ((x * 7 + y * 13) % 5) / 5; // uneven edge, but the same every time
        const order = (x / cols + (rows - y) / rows) / 2 * 0.8 + jitter * 0.2;
        return <span key={i} className="tile" style={{ animationDelay: `${Math.round(order * 200)}ms` }} />;
      })}
    </div>
  );
};
