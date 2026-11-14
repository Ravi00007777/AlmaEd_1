# EdTech Platform

Connects teachers (college students) with learners (school students, whose account is shared with their parent) for online classes, assignments, and tests. See `ARCHITECTURE.md` for the full design — this covers only what's built.

**New here? Start with [`docs/FEATURES.md`](docs/FEATURES.md)**: every feature, who uses it, where it is on the site, and which files, tables and scheduled jobs make it work.

## Stack

- **Framework**: Next.js 14 (App Router) + TypeScript
- **DB**: PostgreSQL via Supabase, accessed through Prisma
- **File storage**: Supabase Storage (assignment/test PDFs)
- **Auth**: NextAuth (Auth.js v5), credentials-based
- **Email**: Resend (class reminders, triggered every 5 minutes by the WhatsApp relay, every 30 by GitHub Actions)
- **Hosting**: Vercel

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in real values, see below
npm run db:push               # sync Prisma schema to a LOCAL/dev DB only
npm run db:seed                 # creates the first admin account
npm run dev
```

App runs at `http://localhost:3000`.

Never run `db:push` against production. Production schema changes are additive SQL files in `prisma/sql/`, run once in Supabase (see `docs/FEATURES.md` → "Database changes").

### Environment variables

See `.env.example` for the full list. Key ones:

- `DATABASE_URL` / `DIRECT_URL` — Supabase Postgres. `DATABASE_URL` must be the **pooled** connection string (port 6543, `pgbouncer=true`) — see `ARCHITECTURE.md`'s "Tech stack" section for why.
- `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` — for Storage uploads. The service-role key is server-only, never exposed to the client — keep it out of any `NEXT_PUBLIC_*` variable.
- `RESEND_API_KEY` / `EMAIL_FROM` — class reminder emails.
- `CRON_SECRET` — checked against the `Authorization` header on `/api/cron/*`, so only Vercel's scheduler (or you, manually, with the right header) can trigger reminders.
- `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` — used once by `npm run db:seed` to create the first admin account. Change the password after first login (there's no in-app password change yet — see `HANDOFF.md`).

Before deploying, create a public Supabase Storage bucket named `resources` (matches `RESOURCES_BUCKET` in `src/lib/supabase.ts`) — uploads will fail until it exists.

## Class recordings (YouTube Live)

Every class is streamed from the teacher's OBS Studio to the AlmaEd YouTube channel as an **unlisted** live broadcast; YouTube keeps it as a video when OBS stops. Google Meet's own recorder needs a paid Workspace plan, and Meet can't be embedded in another site, so the teacher's Classes page opens Meet in a new tab and OBS records the screen.

Flow: teacher → **Classes** → ticks "I have told the student/parent…" → **Start class and recording** (Meet opens; the site makes the broadcast, bound to the teacher's own reusable stream) → **Start Streaming** in OBS. YouTube goes live and ends by itself. Admin → **Recordings** lists every class's status; teacher, students and admin play it inside the site. `/api/cron/check-recordings` (every 30 minutes, `.github/workflows/cron.yml`) marks classes nobody streamed as Missing and flags Public videos, posting to `ALERT_WEBHOOK_URL` if set.

### Fully automatic (no teacher action)

Admin → a batch → **Record automatically** (confirming the families were told). The AlmaEd recorder (Oracle server, `almaed-recorder` repo) then joins each class as host, signed in as almaed.recorder@gmail.com, and streams it; the teacher only joins. The batch's Meet links must be made from that Gmail, so the recorder is the host. Needs `RECORDER_SECRET` in Vercel and on the server, and `prisma/sql/2026-10-19-auto-recorder.sql`.

### One-time setup (by hand)

1. Make a separate AlmaEd YouTube channel, verify it by phone, and click **Create → Go live** once: YouTube enables live streaming 24 hours later.
2. In the Google Cloud project of `GOOGLE_CLIENT_ID`: enable **YouTube Data API v3**, add the scope `https://www.googleapis.com/auth/youtube` to the OAuth consent screen, add the redirect URI `<site>/api/admin/youtube/callback` to the web client, and keep the app **In production** (in Testing the token expires after 7 days).
3. Run `prisma/sql/2026-10-18-class-recordings.sql` in Supabase.
4. In Vercel set `YT_MADE_FOR_KIDS` (`true` or `false`; recording refuses to run without it) and optionally `ALERT_WEBHOOK_URL`; `GOOGLE_TOKEN_KEY` must already be set. Redeploy.
5. Admin → Recordings → **Connect**, and pick the AlmaEd channel; the page then shows the channel's name. The token is stored encrypted, never shown.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The Google OAuth web client (shared with sign-in) |
| `GOOGLE_TOKEN_KEY` | Encrypts the channel's refresh token in the database |
| `YT_MADE_FOR_KIDS` | `true`/`false`, required, no default |
| `CRON_SECRET` | `Authorization: Bearer` for `/api/cron/*` |
| `ALERT_WEBHOOK_URL` | Optional Slack/Discord webhook for missing or public recordings |
| `CLASS_TIMEZONE` | Date in YouTube titles, default `Asia/Kolkata` |

### OBS guide (each teacher, once)

Teacher → Classes → **My OBS setup** → *Show my OBS settings*. In OBS: Settings → Stream → Service "Custom", paste Server and Stream key. Output → Streaming: x264, CBR, 2500 Kbps, keyframe interval 2 s. Video: 1280×720. Sources: Display Capture, microphone and desktop audio. Only stream, never record in OBS: the video is kept on YouTube, so nothing is stored on the teacher's computer. Never share the key (admin can **Rotate key** if it leaks); use an alias name in Meet. **Test my setup** makes a 15-minute unlisted test broadcast.

### Limits

- YouTube API quota: 10,000 units a day. YouTube's quota calculator lists 1 unit for each call used here, so a class start costs about 3; quota errors are shown as such, never swallowed.
- Vercel Hobby crons run only daily, so GitHub Actions calls the check every 30 minutes, which keeps the private repo inside its 2,000 free Actions minutes a month (any free pinger such as cron-job.org works too, with the `Authorization` header).
- Titles are `AlmaED <class id> <date>`: no names, emails or phone numbers ever go to YouTube.

### Manual end-to-end check

1. Teacher: Test my setup, stream from OBS for 2 minutes, stop. The video appears in the test player.
2. Start a real (test-batch) class, stream 2 minutes, stop. In YouTube Studio the video is **Unlisted**.
3. It plays on the teacher's Classes page, in Admin → Recordings (Play), and on the student's batch page.
4. A class started but never streamed shows Missing 30 minutes after its end (or press Check now).
5. Admin → Recordings → Rotate key: the old key stops working in OBS, the new one from the teacher's page works.

## Common commands

```bash
npm run dev          # dev server
npm run build         # production build
npm run typecheck      # tsc --noEmit
npm run lint            # next lint
npm run db:studio        # Prisma Studio GUI
npm run db:push           # push schema changes (no migration history yet)
```

## Project docs

- `ARCHITECTURE.md` — design decisions: scope, roles, domain glossary, data model, tech stack, what's deliberately out of scope for v1.
- `AGENTS.md` — architecture/conventions for AI coding agents (also a useful map for humans).
- `CONTRIBUTING.md` — environment setup, branch/commit conventions.
- `HANDOFF.md` — current state: what's built, what's not, open questions.
- `LESSONS.md` — pitfalls hit before and how they were resolved.
