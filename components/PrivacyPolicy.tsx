import React from 'react';
import { Link } from 'react-router-dom';
import { useContent, usePageTitle } from '../lib/content';
import { RichText } from './RichText';

const PrivacyPolicy: React.FC = () => {
  const { privacy } = useContent().settings;
  usePageTitle('Privacy Policy');
  return (
    <main className="relative z-10 px-5 pt-28 md:pt-40 pb-16">
      <div className="max-w-3xl mx-auto">
        <header className="mb-10 md:mb-16 md:text-center">
          <h1 className="font-serif-italic text-5xl md:text-8xl mb-4">Privacy Policy</h1>
          <p className="label opacity-80">Last updated: {privacy.updated}</p>
        </header>
        <div className="space-y-10 md:space-y-12 text-base leading-relaxed">
          {privacy.sections.map((s, i) => (
            <section key={i}>
              <h2 className="text-lg md:text-xl font-bold mb-3 flex gap-3"><span className="text-yellow-300">{String(i + 1).padStart(2, '0')}.</span>{s.title}</h2>
              <p className="whitespace-pre-line opacity-95 break-words"><RichText text={s.body} /></p>
            </section>
          ))}
        </div>
        <div className="mt-16 pt-8 border-t border-white/10 text-center"><Link to="/" className="label hover:text-yellow-300 inline-block py-3">Back to home</Link></div>
      </div>
    </main>
  );
};

export default PrivacyPolicy;
