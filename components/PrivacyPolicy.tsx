import React from 'react';
import { Link } from 'react-router-dom';
import { useContent, usePageTitle } from '../lib/content';
import { reveal } from '../lib/reveal';
import { CAPTCHA_KEY } from './Captcha';
import { RichText } from './RichText';

const PrivacyPolicy: React.FC = () => {
  const { privacy } = useContent().settings;
  // Added by the site itself, so the policy always matches whether the robot check is on.
  const sections = CAPTCHA_KEY ? [...privacy.sections, { title: 'SPAM PROTECTION', body: 'The contact form uses Google reCAPTCHA to stop spam. It loads only when you start filling in the form. Google then receives information about your device and how you use the form, and may set cookies. Google’s [Privacy Policy](https://policies.google.com/privacy) and [Terms of Service](https://policies.google.com/terms) apply.' }] : privacy.sections;
  usePageTitle('Privacy Policy');
  return (
    <main className="relative z-10 px-5 pt-28 md:pt-40 pb-16">
      <div className="max-w-3xl mx-auto">
        <header ref={reveal} className="mb-10 md:mb-16 md:text-center">
          <h1 className="font-serif-italic text-5xl md:text-8xl mb-4">Privacy Policy</h1>
          <p className="label opacity-80">Last updated: {privacy.updated}</p>
        </header>
        <div className="space-y-10 md:space-y-12 text-base leading-relaxed">
          {sections.map((s, i) => (
            <section key={i} ref={reveal}>
              <h2 className="text-lg md:text-xl font-bold mb-3 flex gap-3"><span className="text-accent">{String(i + 1).padStart(2, '0')}.</span>{s.title}</h2>
              <p className="whitespace-pre-line opacity-95 break-words"><RichText text={s.body} /></p>
            </section>
          ))}
        </div>
        <div className="mt-16 pt-8 border-t border-line text-center"><Link to="/" className="label hover:text-accent inline-block py-3">Back to home</Link></div>
      </div>
    </main>
  );
};

export default PrivacyPolicy;
