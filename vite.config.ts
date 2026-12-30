import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import vercel from './vercel.json';

/** On Vercel these addresses are handled by the files in api/. This makes them work on your own computer too. */
const ROUTES: Record<string, string> = { '/prasiddha-sharma-cv.pdf': './api/cv.js', '/api/contact': './api/contact.js', '/api/visit': './api/visit.js' };
const localApi = (mode: string): Plugin => {
  const robots = new RegExp(vercel.rewrites.find((r) => r.has)!.has![0].value);
  const serve: Connect.NextHandleFunction = async (req, res, next) => {
    const path = req.url?.split('?')[0] ?? '';
    const [, share, kind, slug] = path.match(/^(\/share)?\/(project|archive)\/([^/]+)$/) ?? [];
    const preview = kind && (share || robots.test(req.headers['user-agent'] ?? ''));
    if (preview) (req as any).query = { kind, slug, ...(!share && { page: '1' }) };
    const file = preview ? './api/share.js' : ROUTES[path];
    if (!file) return next();
    process.env = { ...loadEnv(mode, '.', ''), ...process.env };
    const { default: handler } = await import(new URL(file, import.meta.url).href);
    handler(req, res);
  };
  return { name: 'local-api', configureServer: (s) => void s.middlewares.use(serve), configurePreviewServer: (s) => void s.middlewares.use(serve) };
};

export default defineConfig(({ mode }) => ({ server: { port: 3000, host: '0.0.0.0' }, plugins: [react(), localApi(mode)] }));
