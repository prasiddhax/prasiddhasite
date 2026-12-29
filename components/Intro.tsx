import React, { useEffect, useState } from 'react';
import { firstSettings } from '../lib/content';
import { festivalFor } from '../lib/festivals';
import { useTheme } from '../lib/theme';
import { Piece } from './FestivalPiece';
import PixelFlower from './PixelFlower';

// Plays when someone opens the homepage. Links to other pages or sections go straight there.
const shouldPlay = () =>
  window.location.pathname === '/' && !window.location.hash && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Same opening as griffitystudios.com: letters sharpen from right to left, then the name zooms through the screen. */
const Intro: React.FC = () => {
  const [playing, setPlaying] = useState(shouldPlay);
  const [{ hero, festivals }] = useState(firstSettings);
  const festival = festivalFor(festivals);
  const theme = useTheme();

  useEffect(() => {
    if (!playing) return;
    const stop = () => setPlaying(false);
    const timer = setTimeout(stop, 3800);
    window.addEventListener('keydown', stop);
    return () => { clearTimeout(timer); window.removeEventListener('keydown', stop); };
  }, [playing]);

  if (!playing) return null;
  const parts = [...hero.left, '', ...hero.right]; // '' is the flower, or the festival piece
  return (
    <div className="intro" aria-hidden onClick={() => setPlaying(false)}>
      <div className="relative">
        <div className="intro-word font-serif-italic">
          {parts.map((char, i) => (
            <span key={i} className="intro-letter" style={{ animationDelay: `${0.5 + (parts.length - 1 - i) * 0.08}s` }}>
              {char || (festival ? <Piece festival={festival} theme={theme} className="w-[0.406em] h-[0.9375em] ml-[0.07em] mr-[0.03em]" /> : <PixelFlower isSpecial className="w-[0.25em] h-[0.94em] ml-[0.1em] mr-[0.02em]" />)}
            </span>
          ))}
        </div>
        <div className="intro-blur" style={{ width: '30%', '--from': '250%' } as React.CSSProperties} />
        <div className="intro-blur" style={{ width: '10%', '--from': '1200%' } as React.CSSProperties} />
      </div>
    </div>
  );
};

export default Intro;
