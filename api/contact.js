// The contact form: saves the message in the admin, then emails it to Prasiddha.
// Needs RESEND_API_KEY in Vercel for the email part. Without it, messages are only saved.
import { getContent } from '../cv/content.js';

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

const escape = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function notify({ name, email, message }) {
  const key = (process.env.RESEND_API_KEY ?? '').trim();
  if (!key) { console.warn('Contact: RESEND_API_KEY is not set, so no email was sent.'); return false; }
  try {
    const to = process.env.CONTACT_TO || (await getContent()).settings.contact.email;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || 'prasiddha.design <onboarding@resend.dev>',
        to: [to],
        reply_to: email,
        subject: `New message from ${name.replace(/\s+/g, ' ')}`,
        text: `${message}\n\n${name}\n${email}\n\nSent from the contact form on prasiddha.design. Press Reply to answer ${name}.`,
        html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#10182B;max-width:560px"><p style="white-space:pre-wrap;margin:0 0 24px">${escape(message)}</p><p style="border-top:1px solid #C9D6F2;padding-top:16px;margin:0"><b>${escape(name)}</b><br><a href="mailto:${escape(email)}" style="color:#0044CC">${escape(email)}</a></p><p style="font-size:13px;color:#4A5670">Sent from the contact form on prasiddha.design. Press Reply to answer.</p></div>`,
      }),
    });
    if (r.ok) return true;
    console.error('Contact: Resend refused the email.', r.status, await r.text());
  } catch (err) { console.error('Contact: could not send the email.', err.message); }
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
  const { saved, refused } = await save(form);
  if (refused) return json(res, 400, { message: refused });
  const emailed = await notify(form);
  if (!saved && !emailed) return json(res, 503, { message: 'Your message could not be sent right now.' });
  json(res, 200, { ok: true });
}
