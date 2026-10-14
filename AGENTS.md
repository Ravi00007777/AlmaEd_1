# AGENTS.md

Tool-agnostic guidance for any AI coding agent (Claude Code, Copilot, Cursor, Gemini CLI, etc.) working in this repo. `CLAUDE.md` at the repo root just points here — keep this file the source of truth.

Read `ARCHITECTURE.md` first — it has the actual design decisions (scope, roles, domain glossary, what's deliberately out of scope). This file is the map of what exists in code; that file is why it exists.

## Commands

```bash
npm run dev              # start dev server
npm run build             # production build
npm run typecheck          # tsc --noEmit
npm run lint               # next lint
npm run db:push             # push prisma schema to Supabase (no migration files yet)
npm run db:migrate           # prisma migrate dev (would create prisma/migrations/)
npm run db:studio            # Prisma Studio GUI
npm run db:seed               # tsx prisma/seed.ts, creates the first admin
```

`postinstall` runs `prisma generate` automatically. Node >= 20 required.

Two Prisma CLI gotchas hit while setting this up, worth knowing before you rediscover them the hard way:
- The Prisma CLI only auto-loads `.env`, not `.env.local` (Next.js loads both). That's why a root `.env` exists holding just `DATABASE_URL`/`DIRECT_URL` — keep it in sync with `.env.local` by hand.
- `prisma db push` can fail with a confusing `P1014: The underlying table for model X does not exist` when the target database's current schema is very different from the one being pushed (e.g. pushing onto a database that still has an old, unrelated schema). It's not telling the truth about what's wrong. The fix is to drop the old tables/enum types explicitly first (`prisma db execute --file <script>`), then push onto a clean schema, rather than trusting `db push`'s diffing across very different schemas.

## Architecture

**Three roles, enforced in `src/middleware.ts`**: `ADMIN`, `TEACHER`, `STUDENT` (a student's account is shared with their parent — there is no separate parent role, see `ARCHITECTURE.md`). The middleware redirects an unauthenticated request to `/login`, and confines a logged-in user to their own `/admin`, `/teacher`, or `/student` route prefix — pages don't need to re-check role for basic access, but data queries still must filter by the current user's id (a teacher's page must never fetch another teacher's batch by trusting a URL param alone — see the `notFound()` ownership checks in `teacher/batches/[id]/page.tsx` and `student/batches/[id]/page.tsx` for the pattern).

**Route groups**:
- `(auth)/{login,register}` — public. Only students self-register (`register/actions.ts`); teacher accounts are created by admin (`admin/teachers/actions.ts`), there's no public teacher signup.
- `(dashboard)/admin/{teachers,students,batches,payments}` — admin CRUD. Batches are the unit admin actually schedules: one teacher, one or more students, one persistent Meet link (`admin/batches/actions.ts`).
- `(dashboard)/teacher` — a teacher's own batches, their upcoming classes, and resource (assignment/test/note) uploads to Supabase Storage (`teacher/batches/[id]/actions.ts`).
- `(dashboard)/student` — a student's own batches, classes and resources, and `student/payments` (Fees): their own payments, admin's UPI ID (`src/lib/upi.ts`, stored in `AppSetting`) and an "I've paid" button (`Payment.parentPaidAt`/`parentReference`, `prisma/sql/2026-10-08-parent-payments.sql`). Only admin marks a payment received. Teachers never see payments.

**Auth** (`src/lib/auth.ts`): NextAuth v5, Credentials provider only, JWT session strategy (no database sessions — Credentials + adapter sessions don't mix in NextAuth). `role` and `id` are threaded from the DB user through the `jwt` and `session` callbacks; see `src/types/next-auth.d.ts` for the type augmentation that makes `session.user.role` typed instead of `any`.

The config is split in two: `src/lib/auth.config.ts` (no providers, Edge-safe) and `src/lib/auth.ts` (adds the Credentials provider, which pulls in `bcryptjs` and Prisma — both Node-only). `src/middleware.ts` builds its own `NextAuth(authConfig)` instance from the Edge-safe config instead of importing `auth.ts` directly, because middleware runs in the Edge Runtime and bundling `bcryptjs` into it produces build warnings (harmless at first, but the kind of thing that turns into a real break on a future Next.js version). If you add a new provider or callback, decide which file it belongs in — anything Node-only goes only in `auth.ts`, never in `auth.config.ts`.

**Forms use Server Actions, not API routes** — e.g. `admin/batches/new/form.tsx` calls `createBatch` directly. A form driving `useFormState` needs its action shaped `(prevState, formData) => result`; a plain `<form action={fn}>` with no `useFormState` needs `fn` shaped `(formData) => void` — mixing these up is a real TypeScript error (see `cancelClass` vs `addClass` in `admin/batches/actions.ts` for the two working shapes side by side).

**File uploads** go straight from a Server Action to Supabase Storage using the service-role client in `src/lib/supabase.ts` (`supabaseAdmin` — never expose that key to the browser). The bucket (`resources`, from `RESOURCES_BUCKET`) must exist and be public before uploads/downloads will work — it is not created by code.

**Class reminders**: `src/app/api/cron/class-reminders/route.ts`, triggered every 5 minutes by the WhatsApp relay (`CRM_GoWa` repo, `src/reminders.js`, which also sends the WhatsApp reminders on the same 30-minute window), with a GitHub Actions schedule as backup (`.github/workflows/cron.yml`; Vercel Hobby only allows daily crons), guarded by a `CRON_SECRET` bearer token — not by NextAuth, since the scheduler isn't a logged-in user. The workflow needs repo secrets `APP_URL` and `CRON_SECRET`. It emails everyone in a batch when a `Class` is starting within 30 minutes (late, so admin can still move or cancel it first), greeting each student by name with the topic and Meet link, and is the only class message anyone gets: scheduling, moving or cancelling a class sends no email (calendars still update), and stamps `Class.reminderSentAt` so it never double-sends.

**Google Calendar invites and Gmail**: `src/lib/google-calendar.ts`, run by the same cron route. Admin connects the AlmaEd Google account once (admin overview → Connect Google Calendar → `/api/google-calendar/{connect,callback}`); the refresh token is kept in `AppSetting`. Each batch gets its own Google Calendar (`Batch.googleCalendarId`) on the AlmaEd account, holding the next 30 days of scheduled classes as guest-less events (`CalendarEvent` rows with `userId` ''), as admin's overview. Teachers and students get classes into their own calendars by connecting it once from their dashboard ("Connect my Google Calendar", `GoogleConnection`, scope `calendar.app.created`): AlmaEd makes an "AlmaED classes" calendar in their account and the sync writes each class there (`CalendarEvent` rows with their `userId`); it can't see the rest of their calendar. Their refresh tokens are encrypted with `GOOGLE_TOKEN_KEY` (`src/lib/token-seal.ts`, 32 bytes base64, `openssl rand -base64 32`); without it the card is hidden. Disconnect deletes that calendar and revokes the token; deleting the calendar in Google counts as disconnecting. What the sync sends is decided by `plan()` (`src/lib/calendar-plan.ts`, tested): removals first, then changes, new classes, and last relabelling finished classes "✓ Ended" (a class ends when admin marks it, `COMPLETED`, or an hour after it starts; `src/lib/class-status.ts`). Finished classes stay in calendars; cancelled, removed (`REMOVED`: a cancelled class admin took off the lists, kept so the weekly top-up won't recreate it) and deleted classes are deleted, found through `CalendarEvent.calendarId`. Up to 300 Google calls a run; one person's Google error only skips that person. Connections from the earlier calendar.events version are cleaned up by `scripts/cleanup-old-calendar-connections.ts` (run before `prisma/sql/2026-10-06-personal-calendar.sql`). Nothing invites outside guests, because Google blocks a new Gmail account that does. The same connection sends every site email (`src/lib/notify.ts`, class reminders included) from the AlmaEd Gmail, one per address; Resend is only the fallback while nothing is connected. `/privacy` and `/terms` are public pages Google's consent screen links to. Without any connection, each batch page's "Add next 30 days to calendar" button downloads a `.ics` file (`src/lib/ics.ts`, `/api/batches/[id]/calendar`) with 3-hour and 30-minute reminders, for admin, the teacher or a student to import. Uses the Google sign-in client (`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`) unless `GOOGLE_CALENDAR_CLIENT_ID`/`GOOGLE_CALENDAR_CLIENT_SECRET` are set (a Google Cloud OAuth web client with redirect URI `<site>/api/google-calendar/callback`, Calendar API enabled, app published to Production so the token doesn't expire after 7 days).

**Demo classes** (admin → Demo classes, `src/app/(dashboard)/admin/demos/`): one-off demo classes, kept apart from batches. Demo teachers are a saved list (`DemoTeacher`: name, email, WhatsApp; no login, never with the real teachers). A `DemoClass` has a time, Meet link, optional topic, a demo teacher, and a student who is either an existing account (`studentId`) or typed in by admin (`studentName`/`studentEmail`/`studentPhone`/`parentPhone`); `src/lib/demo.ts` gives both one shape. Booking emails a confirmation from the action; the class-reminders cron emails the 30-minute reminder (`reminderSentAt`); the WhatsApp relay (CRM_GoWa `src/demos.js`) sends the WhatsApp confirmation and reminder (`waConfirmedAt`, `waRemindedAt`) to the teacher from the teacher number and to the student and parent from the student number. Cancelling sends nothing. Tables: `prisma/sql/2026-10-10-demo-classes.sql`.

**AI classes** (student → AI classes, `src/app/(dashboard)/student/ai-class/`): self-paced classes reusing the home page's cartoon class (`VideoCall`, `LESSONS` with recorded voices in `public/voice`). A typed doubt pauses the class (`paused`) and `POST /api/lesson` (students only) returns a Gemini-written worked solution (`src/lib/ai-lesson.ts`: each step a spoken line and a short whiteboard line), which plays in the same video as a little lesson (the student's question, then the teacher's steps in the human voice: `POST /api/lesson/voice` speaks each line with Gemini TTS, only lines `/api/lesson` signed for that student; device voice if it fails; needs a billing-enabled `GEMINI_API_KEY`) before the class resumes at the line it stopped at (`initialStep`). 3 doubts per student a day, counted in `AiLessonUse` (`visitor = student:<id>`), because the free Gemini tier allows only a few requests a day. A study doubt the AI could not answer (limit, error) is posted to the batch teacher's doubt chat with `postDoubtMessage`: by itself for a student in one batch, with a tap on the batch for several; off-topic ones are not.

**Prisma schema** (`prisma/schema.prisma`) is the source of truth for the domain — `ARCHITECTURE.md`'s "Domain glossary" section explains the naming choices (`Resource` instead of separate `Assignment`/`Test` tables, `Batch`/`BatchStudent` instead of a separate `Enrollment` table) before you go looking for entities that don't exist under those names.

## Where to look for more context

- `HANDOFF.md` — current state of the project, what's in progress, what's not started.
- `LESSONS.md` — pitfalls hit before, so they aren't hit again.
- `CONTRIBUTING.md` — environment setup, branch/commit conventions.

`CONTEXT.md` (root, not yet written) is reserved for the domain glossary if it ever needs to grow beyond what's already in `ARCHITECTURE.md` — don't create one casually; that requires deliberately disambiguating terms with the project owner, not guessing from the schema.
