// The contact form: saves the message in the admin, then Prasiddha's own Gmail emails it to himself.
// Needs GMAIL_APP_PASSWORD in Vercel for the email part. Without it, messages are only saved.
import nodemailer from 'nodemailer';

const json = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

const readBody = async (req) => {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body; // Vercel has already read it
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 50000) throw new Error('too big'); }
  return JSON.parse(raw);
};

const sameSite = (req) => {
  if (!req.headers.origin) return true;
  try { return new URL(req.headers.origin).host === (req.headers['x-forwarded-host'] ?? req.headers.host); } catch { return false; }
};

/** Saves through the same database function the site used before, which also checks the fields and limits spam. */
async function save({ name, email, message }) {
  const url = (process.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const key = process.env.VITE_SUPABASE_ANON_KEY ?? '';
  if (!url || !key) return { saved: false };
  try {
    const r = await fetch(`${url}/rest/v1/rpc/submit_contact`, {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ p_name: name, p_email: email, p_message: message, p_website: '' }),
    });
    if (r.ok) return { saved: true };
    const error = await r.json().catch(() => null);
    if (error?.code === 'P0001') return { saved: false, refused: error.message }; // our own "check the form" or "too many messages"
    console.error('Contact: could not save.', r.status, error?.message);
  } catch (err) { console.error('Contact: could not reach the database.', err.message); }
  return { saved: false };
}

/** Asks Google whether the "I'm not a robot" tick is real. Off until both reCAPTCHA keys are in Vercel. */
async function robotCheck(token) {
  const secret = (process.env.RECAPTCHA_SECRET_KEY ?? '').trim();
  if (!secret || !(process.env.VITE_RECAPTCHA_SITE_KEY ?? '').trim()) {
    if (secret || process.env.VITE_RECAPTCHA_SITE_KEY) console.warn('Contact: only one of the two reCAPTCHA keys is set, so messages are not checked.');
    return 'ok';
  }
  if (!token || token.length > 5000) return 'missing';
  try {
    const r = await fetch('https://www.google.com/recaptcha/api/siteverify', { method: 'POST', body: new URLSearchParams({ secret, response: token }), signal: AbortSignal.timeout(8000) });
    const answer = await r.json();
    if (answer.success) return 'ok';
    const codes = answer['error-codes'] ?? [];
    console.error('Contact: reCAPTCHA said no.', codes.join(', '));
    return codes.some((c) => /secret|bad-request/.test(c)) ? 'broken' : 'failed';
  } catch (err) { console.error('Contact: could not reach reCAPTCHA.', err.message); return 'broken'; }
}

const escape = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function notify({ name, email, message }) {
  const user = process.env.GMAIL_USER || 'hiprasiddha@gmail.com';
  const pass = (process.env.GMAIL_APP_PASSWORD ?? '').replace(/\s+/g, ''); // Google shows it with spaces
  if (!pass) { console.warn('Contact: GMAIL_APP_PASSWORD is not set, so no email was sent.'); return false; }
  const who = name.replace(/\s+/g, ' ');
  // Gmail may ignore Reply-To on mail you send yourself, so the email also has its own reply link.
  const reply = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Re: your message on prasiddha.design')}`;
  try {
    const gmail = nodemailer.createTransport({
      host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass },
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
    });
    await gmail.sendMail({
      from: { name: 'Prasiddha Sharma', address: user },
      to: user,
      replyTo: { name: who, address: email },
      subject: `New message from ${who}`,
      text: `${message}\n\n${who}\n${email}\n\nSent from the contact form on prasiddha.design. To answer, write to ${email}.`,
      html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#10182B;max-width:560px"><p style="white-space:pre-wrap;margin:0 0 24px">${escape(message)}</p><p style="border-top:1px solid #C9D6F2;padding-top:16px;margin:0 0 20px"><b>${escape(who)}</b><br>${escape(email)}</p><p style="margin:0 0 24px"><a href="${escape(reply)}" style="display:inline-block;background:#0044CC;color:#FFFFFF;padding:12px 20px;text-decoration:none;font-weight:bold">Reply to ${escape(who)}</a></p><p style="font-size:13px;color:#4A5670;margin:0">Sent from the contact form on prasiddha.design.</p></div>`,
    });
    return true;
  } catch (err) { console.error('Contact: Gmail did not send the email.', err.code, err.message); }
  return false;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return json(res, 405, { message: 'Not allowed' }); }
  if (!sameSite(req)) return json(res, 403, { message: 'Not allowed' });
  let body;
  try { body = await readBody(req); } catch { return json(res, 400, { message: 'Please check the form and try again' }); }
  const field = (k) => String(body?.[k] ?? '').trim();
  const form = { name: field('name'), email: field('email'), message: field('message') };
  if (field('website')) return json(res, 200, { ok: true }); // hidden field that only bots fill in
  if (!form.name || form.name.length > 120 || form.email.length > 200 || !/^[^@\s<>",;]+@[^@\s<>",;]+\.[^@\s<>",;]+$/.test(form.email) || !form.message || form.message.length > 5000) {
    return json(res, 400, { message: 'Please check the form and try again' });
  }
  const check = await robotCheck(field('captcha'));
  if (check === 'broken') return json(res, 503, { message: 'The robot check is not working right now.' });
  if (check !== 'ok') return json(res, 400, { message: check === 'missing' ? 'Please tick “I’m not a robot” first.' : 'The robot check ran out. Please tick it again.' });
  const { saved, refused } = await save(form);
  if (refused) return json(res, 400, { message: refused });
  const emailed = await notify(form);
  if (!saved && !emailed) return json(res, 503, { message: 'Your message could not be sent right now.' });
  json(res, 200, { ok: true });
}
