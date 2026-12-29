import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** On Vercel the CV comes from api/cv.js. This makes the same address work on your own computer. */
const localCv = (mode: string): Plugin => {
  const serve: Connect.NextHandleFunction = async (req, res, next) => {
    if (req.url?.split('?')[0] !== '/prasiddha-sharma-cv.pdf') return next();
    Object.assign(process.env, loadEnv(mode, '.', 'VITE_'));
    const { default: handler } = await import(new URL('./api/cv.js', import.meta.url).href);
    handler(req, res);
  };
  return { name: 'local-cv', configureServer: (s) => void s.middlewares.use(serve), configurePreviewServer: (s) => void s.middlewares.use(serve) };
};

export default defineConfig(({ mode }) => ({ server: { port: 3000, host: '0.0.0.0' }, plugins: [react(), localCv(mode)] }));
