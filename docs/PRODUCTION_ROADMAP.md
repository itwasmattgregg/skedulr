# Skedulr — Production Roadmap

Living checklist for work after the MVP full loop. Update this file as we learn from real usage and demos.

## Infra & deploy

- [ ] Hosted Supabase project (prod + staging)
- [ ] Migrations in CI; secrets management (no keys in repo)
- [ ] Vercel (or similar) deploy for Next.js; preview envs per PR
- [ ] Custom domain, HTTPS
- [ ] PWA install on managed iPads (MDM / Home Screen notes)

## Auth & devices

- [ ] PIN rotation / reset by admin
- [ ] Lockout after failed PIN attempts
- [ ] Session TTL tuned for shared classroom iPads
- [ ] Device kiosk / Guided Access guidance; optional device pairing
- [ ] Teacher invite emails; hardened password reset
- [ ] Move student-login to Supabase Edge Function if we want it off the Next server

## Data & correctness

- [ ] Stronger rule engine (server-side enforce on every claim + week submit gate)
- [ ] Waitlists, overbook policies, freeze window before week starts
- [ ] Audit log of enrollment changes; admin undo
- [ ] Multi-week templates / copy prior week
- [ ] Timezone edge cases and DST

## Realtime & scale

- [ ] Load-test concurrent claim storms (whole school at open time)
- [ ] Seat-count materialization / caching if needed
- [ ] Presence indicators (“others viewing this slot”)

## Ops & compliance

- [ ] FERPA-oriented data handling notes; retention / export / delete student
- [ ] Backups, PITR, incident runbooks
- [ ] Observability: Sentry, structured logs, Supabase advisors in CI
- [ ] Support admin / super-admin across schools

## Product beyond MVP

- [ ] Parent view (read-only schedule)
- [ ] Notifications when week opens
- [ ] Attendance, reporting, CSV import of students
- [ ] Accessibility audit (VoiceOver on iPad)
- [ ] Native shell later if needed
- [ ] District / multi-campus hierarchy

## Polish

- [ ] Design system pass, empty states
- [ ] Offline messaging (claims require network)
- [ ] Printable / PDF weekly schedule
- [ ] Localization if schools need it

## Decisions / open questions

- **MVP auth:** Student login uses deterministic emails (`{code}@{school}.skedulr.local`) with the PIN as the Auth password, via Next.js `/api/auth/student-login`. Optional Edge Function remains under `supabase/functions/student-login` for a later production move.
- **MVP rules:** Study-hour caps enforced in `claim_seat`; `min_from_set` shown in the student UI. Full submit-gate enforcement is post-MVP.
- **Hosted demo:** Free Supabase project `Skedulr` (us-east-1) seeded with DEMO school; local Docker optional when available.
- **Concurrent seats:** `claim_seat` takes `FOR UPDATE` on the offering row so last-seat races serialize in Postgres. Client patches enrollments from Realtime payloads (replica identity FULL) with a debounced reconcile — no full-page refetch on every peer claim.
- **Open:** Exact PIN length policy (currently 4 digits in seed)? Soft vs hard lock when week closes?
- **Open:** Should study hours count toward the same “fill every block” rule as classes? (Yes in MVP.)
