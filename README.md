# prasiddha.design

Portfolio and blog of Prasiddha Sharma. React, TypeScript, Vite and Tailwind on Vercel, with Supabase behind `/admin`.

- `App.tsx`, `components/`: the public site
- `admin/`: the admin panel (loaded only on `/admin`)
- `cv/`, `api/cv.js`: the CV PDF, built from the site's content on each download
- `supabase/`: database setup, run by hand in the Supabase SQL Editor
- `content/fallback.json`: built-in content, shown if the database is not connected or not reachable

First-time setup of the admin: see [ADMIN-SETUP.md](ADMIN-SETUP.md).

## Run locally
    npm install
    cp .env.example .env.local   # optional: add the Supabase values
    npm run dev

`npm run check` type-checks the project.
