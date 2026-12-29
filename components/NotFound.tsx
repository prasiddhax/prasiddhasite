import React from 'react';
import { Link } from 'react-router-dom';
import { reveal } from '../lib/reveal';

const NotFound: React.FC<{ what?: string; to?: string; back?: string }> = ({ what = 'Page', to = '/', back = 'Back to home' }) => (
  <main className="relative z-10 min-h-[80svh] flex flex-col items-center justify-center text-center px-5">
    <h1 ref={reveal} className="font-serif-italic text-4xl md:text-6xl mb-4">{what} not found</h1>
    <Link to={to} className="text-accent underline underline-offset-4 py-3">{back}</Link>
  </main>
);

export default NotFound;
