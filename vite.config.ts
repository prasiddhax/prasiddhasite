import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** On Vercel these addresses are handled by the files in api/. This makes them work on your own computer too. */
const ROUTES: Record<string, string> = { '/prasiddha-sharma-cv.pdf': './api/cv.js', '/api/contact': './api/contact.js', '/api/visit': './api/visit.js' };
const localApi = (mode: string): Plugin => {
  const serve: Connect.NextHandleFunction = async (req, res, next) => {
    const file = ROUTES[req.url?.split('?')[0] ?? ''];
    if (!file) return next();
    process.env = { ...loadEnv(mode, '.', ''), ...process.env };
    const { default: handler } = await import(new URL(file, import.meta.url).href);
    handler(req, res);
  };
  return { name: 'local-api', configureServer: (s) => void s.middlewares.use(serve), configurePreviewServer: (s) => void s.middlewares.use(serve) };
};

export default defineConfig(({ mode }) => ({ server: { port: 3000, host: '0.0.0.0' }, plugins: [react(), localApi(mode)] }));
