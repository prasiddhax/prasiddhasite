// Content eases in the first time it is scrolled to. Use as a ref: <div ref={reveal}> or <div ref={wipe}>.
// The styles are in index.css under "Page animations".
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let observer: IntersectionObserver | undefined;
const watch = () => observer ??= new IntersectionObserver((entries) => {
  // Things that arrive together follow each other, instead of all moving at once.
  entries.filter((e) => e.isIntersecting || e.boundingClientRect.bottom < 0).forEach((e, i) => {
    const el = e.target as HTMLElement;
    el.style.setProperty('--wait', `${Math.min(i, 6) * 80}ms`);
    el.dataset.reveal = 'in';
    observer!.unobserve(el);
  });
}, { rootMargin: '0px 0px -8% 0px' });

const start = (kind: string) => (el: HTMLElement | null) => {
  if (el?.dataset.reveal === 'in') return; // links are handed over again on every render, but play only once
  if (!el || calm() || document.body.classList.contains('is-admin')) return;
  el.dataset.kind = kind;
  el.dataset.reveal = 'waiting';
  watch().observe(el);
  return () => observer?.unobserve(el);
};

/** Fades in while rising a little. */
export const reveal = start('rise');
/** Uncovers a picture from the bottom up, in pixel-like steps. */
export const wipe = start('wipe');
/** Draws a line from top to bottom. */
export const draw = start('draw');
