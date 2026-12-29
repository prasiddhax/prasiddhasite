import React, { useState } from 'react';
import { trackEvent } from '../lib/analytics';
import { api, isConnected, useContent } from '../lib/content';
import Captcha, { CAPTCHA_KEY } from './Captcha';
import PixelFlower from './PixelFlower';

const input = 'bg-transparent border-0 border-b-2 border-ink/30 focus:border-accent focus:outline-none rounded-none py-3 md:py-5 w-full text-lg md:text-2xl placeholder:text-ink/50 transition-colors';

const ContactForm: React.FC = () => {
  const { contact } = useContent().settings;
  const [form, setForm] = useState({ name: '', email: '', message: '', website: '' });
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const [started, setStarted] = useState(false);
  const [token, setToken] = useState('');
  const [round, setRound] = useState(0);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isConnected) {
      window.location.href = `mailto:${contact.email}?subject=${encodeURIComponent(`Message from ${form.name}`)}&body=${encodeURIComponent(`${form.message}\n\n${form.name}\n${form.email}`)}`;
      return;
    }
    if (CAPTCHA_KEY && !token) return setError('Please tick “I’m not a robot” first.');
    setState('sending');
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, captcha: token }) });
      if (res.status === 400) throw new Error((await res.json()).message);
      // If the emailing step itself is broken, still save the message in the admin. With the robot check on, nothing goes around it.
      if (!res.ok && CAPTCHA_KEY) throw new Error('Your message could not be sent right now. Please try again.');
      if (!res.ok) await api('rpc/submit_contact', { method: 'POST', body: JSON.stringify({ p_name: form.name, p_email: form.email, p_message: form.message, p_website: form.website }) });
      setState('sent');
      trackEvent('contact');
      setForm({ name: '', email: '', message: '', website: '' });
      setToken('');
    } catch (err) {
      setRound((n) => n + 1); // each tick works for one try only
      setState('idle');
      setError(err instanceof TypeError ? '' : (err as Error).message);
      if (err instanceof TypeError) setError('Your message could not be sent. Please check your connection.');
    }
  };

  if (state === 'sent') {
    return (
      <div className="py-16 text-center animate-fade-in" role="status">
        <div className="w-16 h-16 mx-auto mb-6"><PixelFlower colorPrimary="#FFD700" className="w-full h-full" /></div>
        <h3 className="font-serif-italic text-4xl mb-4 text-accent">Message Received!</h3>
        <p className="text-base opacity-80">I'll get back to you as soon as I leave the garden.</p>
        <button type="button" onClick={() => setState('idle')} className="label underline underline-offset-4 mt-6 py-3">Send another</button>
      </div>
    );
  }

  return (
    <div className="bg-card border border-line p-5 sm:p-8 md:p-14 relative">
      <div className="absolute -top-5 right-2 md:-right-5 w-12 h-12 md:w-14 md:h-14" aria-hidden>
        <PixelFlower colorPrimary="#FFD700" colorSecondary="#8B4513" className="w-full h-full" />
      </div>
      <form onSubmit={submit} onFocus={() => setStarted(true)} className="flex flex-col gap-8 md:gap-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10">
          <label className="block"><span className="label opacity-80">Your name</span>
            <input type="text" required maxLength={120} autoComplete="name" placeholder="Jean Dupont" value={form.name} onChange={set('name')} className={input} /></label>
          <label className="block"><span className="label opacity-80">Your email</span>
            <input type="email" required maxLength={200} autoComplete="email" placeholder="hello@world.com" value={form.email} onChange={set('email')} className={input} /></label>
        </div>
        <label className="block"><span className="label opacity-80">Your message</span>
          <textarea required rows={4} maxLength={5000} placeholder="Tell me about your project..." value={form.message} onChange={set('message')} className={`${input} resize-y`} /></label>
        <label className="absolute -left-[9999px]" aria-hidden>Website<input type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} /></label>
        {CAPTCHA_KEY && <Captcha active={started} round={round} onToken={setToken} />}
        {error && (
          <p role="alert" className="text-sm bg-white text-red-800 border border-red-700 p-3">
            {error} You can also email <a className="underline" href={`mailto:${contact.email}`}>{contact.email}</a>.
          </p>
        )}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-between sm:items-center gap-5">
          <p className="text-xs opacity-80 leading-relaxed sm:max-w-[220px]">* {contact.replyNote}</p>
          <button type="submit" disabled={state === 'sending'}
            className="w-full sm:w-auto min-h-[56px] px-8 font-bold tracking-[0.2em] uppercase text-sm bg-button text-onbutton hover:bg-buttonhover transition-colors disabled:opacity-60">
            {state === 'sending' ? 'Sending...' : 'Send message →'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ContactForm;
