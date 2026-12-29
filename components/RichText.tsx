import React from 'react';
import { safeUrl } from '../lib/links';

/** Supports **bold**, *italic* and [link text](https://address). Everything else is plain text. */
export const RichText: React.FC<{ text: string }> = ({ text }) => (
  <>
    {(text ?? '').split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g).map((part, i) => {
      if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i} className="text-yellow-300">{part.slice(2, -2)}</strong>;
      if (/^\*[^*]+\*$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
      const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (link) {
        const href = safeUrl(link[2]);
        if (!href) return link[1];
        const external = /^https?:/i.test(href);
        return (
          <a key={i} href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="text-yellow-300 underline underline-offset-4 hover:text-white">{link[1]}</a>
        );
      }
      return part;
    })}
  </>
);
