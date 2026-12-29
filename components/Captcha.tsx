import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../lib/theme';

/** Google's "I'm not a robot" box. It is off until VITE_RECAPTCHA_SITE_KEY is added in Vercel. */
export const CAPTCHA_KEY = (import.meta.env.VITE_RECAPTCHA_SITE_KEY ?? '').trim();

interface Google { render: (el: HTMLElement, options: object) => number; ready: (cb: () => void) => void }
let loading: Promise<Google> | undefined;
const load = () => loading ??= new Promise<Google>((resolve, reject) => {
  const fail = () => { loading = undefined; script.remove(); reject(new Error('blocked')); };
  const script = document.createElement('script');
  script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
  script.async = true;
  script.onerror = fail;
  const timer = setTimeout(fail, 15000);
  script.onload = () => { const g = (window as unknown as { grecaptcha?: Google }).grecaptcha; if (g) g.ready(() => { clearTimeout(timer); resolve(g); }); };
  document.head.appendChild(script);
});

/** Google's code is only fetched once someone starts filling in the form (`active`). Change `round` for a fresh box. */
const Captcha: React.FC<{ active: boolean; round: number; onToken: (token: string) => void }> = ({ active, round, onToken }) => {
  const theme = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'blocked'>('loading');
  const [again, setAgain] = useState(0);

  useEffect(() => {
    if (!active) return;
    let gone = false;
    onToken('');
    load().then((g) => {
      if (gone || !box.current) return;
      const el = document.createElement('div'); // Google can't draw twice in the same place
      box.current.replaceChildren(el);
      g.render(el, {
        sitekey: CAPTCHA_KEY, theme: theme === 'light' ? 'light' : 'dark', size: box.current.clientWidth < 304 ? 'compact' : 'normal',
        callback: onToken, 'expired-callback': () => onToken(''), 'error-callback': () => { onToken(''); setState('blocked'); },
      });
      setState('ready');
    }).catch(() => { if (!gone) setState('blocked'); });
    return () => { gone = true; };
  }, [active, round, theme, again, onToken]);

  if (!active) return null;
  return (
    <div>
      <div ref={box} className={state === 'ready' ? 'min-h-[78px]' : ''} />
      {state === 'loading' && <p className="text-sm opacity-80">Loading the robot check…</p>}
      {state === 'blocked' && (
        <p role="alert" className="text-sm">The robot check could not load. Turn off your ad blocker for this page, then{' '}
          <button type="button" className="underline underline-offset-4 py-2 text-accent" onClick={() => { setState('loading'); setAgain((n) => n + 1); }}>try again</button>.</p>
      )}
    </div>
  );
};

export default Captcha;
