import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import App from './App';
import { SECTIONS } from './lib/links';

const Admin = lazy(() => import('./admin/Admin'));

// Old links looked like prasiddha.design/#/archive and prasiddha.design/#about. Keep them working.
if (window.location.hash.startsWith('#/')) {
  window.history.replaceState(null, '', window.location.hash.slice(1));
} else if (window.location.pathname === '/' && SECTIONS.includes(window.location.hash.slice(1))) {
  window.history.replaceState(null, '', `/${window.location.hash.slice(1)}`);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/admin/*" element={<Suspense fallback={<div className="min-h-screen bg-[#f6f6f4]" />}><Admin /></Suspense>} />
        <Route path="/*" element={<App />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
