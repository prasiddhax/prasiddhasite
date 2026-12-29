// prasiddha.design/prasiddha-sharma-cv.pdf - a fresh CV, built from the site's current content.
import { getContent } from '../cv/content.js';
import { renderCv } from '../cv/document.js';

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; res.setHeader('Allow', 'GET, HEAD'); return res.end(); }
  try {
    const content = await getContent();
    if (!content.settings.cv.show) { res.statusCode = 404; return res.end('The CV is not available right now.'); }
    const pdf = await renderCv(content);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="Prasiddha-Sharma-CV.pdf"');
    res.setHeader('Content-Length', pdf.length);
    // Shared for half a minute so a busy moment doesn't rebuild it every time.
    res.setHeader('Cache-Control', content.live ? 'public, max-age=0, s-maxage=30' : 'no-store');
    res.end(req.method === 'HEAD' ? undefined : pdf);
  } catch (err) {
    console.error('CV failed', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end('The CV could not be created. Please try again in a minute.');
  }
}
