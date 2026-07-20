# Skedulr

**Kids pick their own week. Seats update live.**

Skedulr is a PWA for schools where students build their schedule on iPads — block by block — while teachers define classes and study hours, and admins control the school calendar, capacity rules, and when scheduling opens.

It is built for “revolutionary” school models: flexible days, student agency, and real concurrent enrollment (many students tapping the same popular class at once).

---

## Intent

Traditional bell schedules assign every student the same day. Skedulr flips that:

1. The school defines **time blocks** (e.g. 6 slots Monday–Friday).
2. Teachers publish **classes** and **study hours** with capacity and meeting patterns (MWF Block 1, or Mon one block / Fri another).
3. An admin **opens a scheduling week**.
4. Students must choose **something for every block** — seats are claimed immediately, released if they change their mind, and counts stay in sync for everyone else.

Flexible rules keep freedom from becoming chaos (max study hours per day/week, “at least 1 of these core electives,” etc.).

---

## Screenshots (demo school `DEMO`)

### Landing

![Skedulr landing page](docs/screenshots/01-landing.png)

### Student — school code + PIN

![Student login](docs/screenshots/02-student-login.png)

Empty week grid once scheduling is open — every cell is a block to fill, with live seat awareness:

![Student week grid](docs/screenshots/03-student-week-grid.png)

Tap a cell to claim a seat. Counts update live as classmates pick:

![Student slot picker](docs/screenshots/04-student-slot-picker.png)

Progress and rule badges update as the week fills in:

![Student week partially filled](docs/screenshots/05-student-week-filled.png)

### Admin — open the week and run the school

Staff sign-in:

![Staff login](docs/screenshots/06-staff-login.png)

School overview (offerings, students, open week):

![Admin overview](docs/screenshots/07-admin-overview.png)

Open / close scheduling weeks:

![Admin weeks](docs/screenshots/08-admin-weeks.png)

People (teachers + students with login codes):

![Admin people](docs/screenshots/09-admin-people.png)

Time blocks and scheduling rules:

![Admin blocks](docs/screenshots/11-admin-blocks.png)

![Admin rules](docs/screenshots/10-admin-rules.png)

### Teacher — catalog and roster

Offerings with meeting patterns and capacity:

![Teacher offerings](docs/screenshots/13-teacher-offerings.png)

Who enrolled this open week:

![Teacher roster](docs/screenshots/14-teacher-roster.png)

---

## How to use (demo walkthrough)

App should be running at [http://localhost:3000](http://localhost:3000) (`npm run dev`).

### 1. Student (iPad-style week)

1. Open **Student sign in** (or `/student-login`).
2. School code **`DEMO`**, student code **`AVA1`** (also `BEN2` / `CORA3`), PIN **`1234`**.
3. You land on **My week** — a Mon–Fri × block grid.
4. Tap **Choose…** on any empty cell → pick a class or study hour.
5. Seat counts (`3/8`) update live; nearly full classes warn; full classes block new claims.
6. Change your mind anytime in an open week — your previous seat is released.
7. Watch the **Filled** bar and yellow rule badges (e.g. core elective minimums).

Tip: open two browsers as `AVA1` and `BEN2` and race the same small class to see concurrent seat claiming.

### 2. Admin

1. **Staff sign in** → `admin@demo.skedulr.local` / `password123`.
2. **Weeks** — open a week so students can schedule (only one open at a time is the intended flow).
3. **Blocks** — define the day’s slots (label + start/end).
4. **Rules** — max study hours (day/week), minimums from a set of classes.
5. **People** — create teachers (email/password) and students (login code + PIN).  
   Creating people in-app needs `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`; demo users are already seeded.

### 3. Teacher

1. Staff sign in → `teacher@demo.skedulr.local` / `password123`.
2. **My offerings** — create classes or study hours, set capacity, pick days + one shared block.
3. **Roster** — see who claimed seats for an offering in the open week.

For Mon at Block 4 and Fri at Block 5 (different times), create two offerings or use patterns like the seeded **Art Atelier**.

---

## Quick start

```bash
cp .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
# Optional: SUPABASE_SERVICE_ROLE_KEY to create people from the admin UI

npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo credentials

| Role | How to sign in |
|------|----------------|
| Student | `/student-login` → school `DEMO`, code `AVA1` / `BEN2` / `CORA3`, PIN `1234` |
| Admin | `/login` → `admin@demo.skedulr.local` / `password123` |
| Teacher | `/login` → `teacher@demo.skedulr.local` / `password123` |

### Re-seed / reopen a week

If the student grid says scheduling isn’t open, open a week in **Admin → Weeks**, or run [`supabase/seed.sql`](supabase/seed.sql) in the Supabase SQL editor (creates DEMO school, offerings, users, and an open week).

```bash
# Local Supabase (requires Docker)
npm run db:start
npm run db:reset
# then apply supabase/seed.sql
```

---

## App map

| Path | Who | Purpose |
|------|-----|---------|
| `/` | Everyone | Landing |
| `/student-login` | Students | School code + PIN |
| `/login` | Admin / teacher | Email + password |
| `/app/schedule` | Students | Live week grid |
| `/app` | Staff | Overview |
| `/app/admin/*` | Admin | Blocks, people, rules, weeks |
| `/app/teacher/*` | Teacher | Offerings, roster |

---

## Stack

- Next.js (App Router) + TypeScript + Tailwind — installable PWA
- Supabase Auth, Postgres, Realtime, RLS
- Atomic `claim_seat` / `release_seat` RPCs (row locks under concurrent taps)
- Post-MVP checklist: [`docs/PRODUCTION_ROADMAP.md`](docs/PRODUCTION_ROADMAP.md)

Screenshots in this README were captured from the live demo UI (`docs/screenshots/`).
