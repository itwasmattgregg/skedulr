# Skedulr

Student-driven weekly class scheduling — Next.js PWA + Supabase.

Students sign in with **school code + student code + PIN**, then fill every time block on a landscape week grid. Seats claim/release atomically with live Realtime updates.

## Quick start

```bash
cp .env.example .env.local
# .env.local is already pointed at the Skedulr Supabase project if you kept the generated values.
# Optional: add SUPABASE_SERVICE_ROLE_KEY from the Supabase dashboard to create people in-app.

npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo credentials

| Role | Sign in |
|------|---------|
| Admin | Staff login → `admin@demo.skedulr.local` / `password123` |
| Teacher | Staff login → `teacher@demo.skedulr.local` / `password123` |
| Student | Student login → school `DEMO`, code `AVA1` (or `BEN2` / `CORA3`), PIN `1234` |

### Re-seed demo data

With Docker + local Supabase, or against the remote project via SQL Editor:

```bash
# Local (requires Docker Desktop)
npm run db:start
npm run db:reset   # applies migrations; configure seed in config if desired
# Or run supabase/seed.sql in the Supabase SQL editor
```

## Routes

- `/` — landing
- `/login` — staff email/password
- `/student-login` — school code + PIN
- `/app` — staff overview
- `/app/admin/*` — blocks, people, rules, weeks
- `/app/teacher/*` — offerings, roster
- `/app/schedule` — student week grid (iPad landscape)

## Docs

- Post-MVP checklist: [`docs/PRODUCTION_ROADMAP.md`](docs/PRODUCTION_ROADMAP.md)

## Stack

- Next.js App Router + TypeScript + Tailwind
- Supabase Auth, Postgres, Realtime, RLS
- `claim_seat` / `release_seat` RPCs for concurrent seats
- PWA manifest (landscape-oriented)
