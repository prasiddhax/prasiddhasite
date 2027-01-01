import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Festival, Theme, cellsOf, colourOf } from '../lib/festivals';
import { FLOWER, Pixel, play } from '../lib/festivalPlay';
import { useTheme } from '../lib/theme';
import { calm } from '../lib/reveal';
import { trackEvent } from '../lib/analytics';
import PixelFlower from './PixelFlower';

/** A festival piece standing still, 13 by 30 pixels. Give it a height; the width follows. */
export const Piece: React.FC<{ festival: Festival; theme: Theme; className?: string }> = ({ festival, theme, className }) => {
  const paths = useMemo(() => {
    const by: Record<string, string> = {};
    cellsOf(festival).forEach(([x, y, c]) => { by[c] = `${by[c] ?? ''}M${x} ${y}h1v1h-1z`; });
    return Object.entries(by);
  }, [festival]);
  return (
    <svg viewBox="0 0 13 30" shapeRendering="crispEdges" className={className} aria-hidden>
      {paths.map(([c, d]) => <path key={c} d={d} fill={colourOf(c, theme)} />)}
    </svg>
  );
};

// The canvas is bigger than the piece, so kites and sparks have room to fly.
const W = 78, H = 54, LEFT = 32, TOP = 16;
const SLOW = ['thanksgiving', 'newyear', 'earth', 'birthday', 'kukurtihar'];

/** The piece inside the big name: the everyday flower or the festival. It plays once when touched. */
export const NamePiece: React.FC<{ festival?: Festival }> = ({ festival }) => {
  const theme = useTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState(0); // 0 is resting; each touch counts up, which starts the animation again
  const key = festival?.key ?? 'flower';
  const cells = useMemo<Pixel[]>(() => (festival ? cellsOf(festival) : FLOWER), [festival]);

  useEffect(() => setRun(0), [key]);
  useEffect(() => {
    const g = canvas.current?.getContext('2d');
    if (!run || !g) return;
    const start = performance.now();
    const ms = SLOW.includes(key) ? 2300 : 1800;
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.max(0, Math.min(1, (now - start) / ms));
      if (t === 1) return setRun(0);
      g.clearRect(0, 0, W, H);
      for (const [x, y, c] of play(key, cells, t)) {
        g.fillStyle = theme === 'dark' && c === 'K' && key === 'halloween' ? '#8A8F9C' : colourOf(c, theme, key); // bats need to show on black
        g.fillRect(x + LEFT, y + TOP, 1, 1);
      }
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [run, key, cells, theme]);

  // --p is the size of one pixel. The flower keeps the size it always had.
  const size = festival
    ? '[--p:0.65vw] md:[--p:0.5vw] w-[calc(var(--p)*13)] h-[calc(var(--p)*30)] ml-[1.4vw] mr-[0.6vw]'
    : '[--p:0.41667vw] md:[--p:0.33333vw] w-[calc(var(--p)*12)] h-[calc(var(--p)*30)] ml-[2vw] mr-[0.5vw]';
  return (
    <button type="button" onClick={() => { if (calm()) return; if (!run) trackEvent('piece_touch', key); setRun((n) => n + 1); }} aria-label={`Play the ${festival?.thing ?? 'flower'} animation`}
      className={`relative shrink-0 cursor-pointer touch-manipulation transition-transform active:scale-95 [-webkit-tap-highlight-color:transparent] before:absolute before:-inset-x-[1vw] before:-inset-y-3 before:content-[''] ${size}`}>
      <span className={`block w-full h-full ${run ? 'invisible' : ''}`}>
        {festival ? <Piece festival={festival} theme={theme} className="w-full h-full" /> : <PixelFlower isSpecial className="block w-full h-full" />}
      </span>
      {run > 0 && (
        <canvas ref={canvas} width={W} height={H} aria-hidden className="pixel-art absolute max-w-none pointer-events-none z-10"
          style={{ left: `calc(var(--p) * -${LEFT})`, top: `calc(var(--p) * -${TOP})`, width: `calc(var(--p) * ${W})`, height: `calc(var(--p) * ${H})` }} />
      )}
    </button>
  );
};
