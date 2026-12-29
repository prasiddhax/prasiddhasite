import React, { useEffect, useRef } from 'react';
import { Festival, colourOf } from '../lib/festivals';
import { useTheme } from '../lib/theme';
import { calm } from '../lib/reveal';

const RISING = ['valentines', 'halloween', 'tihar'];

/** Small matching bits that drift behind the homepage while a festival is on. */
const FestivalSky: React.FC<{ festival: Festival }> = ({ festival }) => {
  const theme = useTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  const bits = useRef<{ x: number; y: number; speed: number; sway: number }[]>([]);

  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext('2d')!;
    const { bits: shapes, key } = festival;
    const up = RISING.includes(key);
    let frame = 0, last = 0, w = 0, h = 0;

    const draw = (now: number) => {
      const seconds = Math.min(0.05, (now - last) / 1000); // no jump after the tab was hidden
      last = now;
      const px = w < 768 ? 3 : 5;
      g.clearRect(0, 0, w, h);
      bits.current.slice(0, w < 768 ? 10 : 22).forEach((b, i) => {
        b.y = (b.y + (up ? -1 : 1) * b.speed * seconds + 1) % 1;
        const shape = shapes[i % shapes.length];
        const x = Math.round(b.x * w + 12 * Math.sin(now / 2600 + b.sway));
        const y = Math.round(b.y * (h + 60) - 30);
        g.globalAlpha = [0.55, 0.75, 0.95][i % 3];
        shape.forEach((row, r) => [...row].forEach((c, k) => {
          if (c === '.') return;
          g.fillStyle = theme === 'dark' && c === 'K' ? '#8A8F9C' : colourOf(c, theme);
          g.fillRect(x + k * px, y + r * px, px, px);
        }));
      });
    };
    const size = () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      w = el.clientWidth; h = el.clientHeight;
      el.width = w * ratio; el.height = h * ratio;
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(last);
    };
    // Quieter once you scroll down to read.
    const onScroll = () => { el.style.opacity = window.scrollY > window.innerHeight * 0.6 ? '0.3' : '1'; };

    if (!bits.current.length) bits.current = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), speed: 0.025 + 0.03 * Math.random(), sway: Math.random() * 6 }));
    size(); onScroll();
    if (!calm()) frame = requestAnimationFrame(function step(now) { draw(now); frame = requestAnimationFrame(step); });
    window.addEventListener('resize', size);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', size); window.removeEventListener('scroll', onScroll); };
  }, [festival, theme]);

  return <canvas ref={canvas} className="absolute inset-0 w-full h-full transition-opacity duration-500" />;
};

export default FestivalSky;
