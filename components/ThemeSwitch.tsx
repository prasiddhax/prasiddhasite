import React from 'react';
import { trackEvent } from '../lib/analytics';
import { THEMES, setTheme, useTheme } from '../lib/theme';

/** Three squares: white, blue, black. The outlined one is in use. `labels` shows the names too. */
const ThemeSwitch: React.FC<{ labels?: boolean; className?: string }> = ({ labels, className = '' }) => {
  const theme = useTheme();
  return (
    <div role="group" aria-label="Colour theme" className={`${labels ? 'flex flex-wrap gap-2' : 'flex border border-line bg-card p-0.5'} ${className}`}>
      {THEMES.map((t) => (
        <button key={t.id} type="button" aria-pressed={theme === t.id} aria-label={`${t.label} theme`} title={t.label} onClick={() => { if (theme !== t.id) trackEvent('theme', t.id); setTheme(t.id); }}
          className={`flex items-center justify-center gap-2 border-2 ${theme === t.id ? 'border-accent' : labels ? 'border-line' : 'border-transparent hover:border-line'} ${labels ? 'min-h-[48px] px-3 text-sm' : 'w-9 h-10 md:w-8 md:h-8'}`}>
          <span className="w-4 h-4 shrink-0 border border-[#8A97B5]" style={{ backgroundColor: t.page }} />
          {labels && t.label}
        </button>
      ))}
    </div>
  );
};

export default ThemeSwitch;
