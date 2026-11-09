# AlmaED roadmap

Growing AlmaED from a batch-tutoring app into a full tutoring platform. Every feature is AlmaED's own:
no competitor names, trademarks, copy, images, worksheets or report designs.

Status: `[ ]` not started, `[~]` partly exists already, `[x]` done.

## Stack (as found, 2026-11-09)

- **App**: Next.js 14.2 App Router, React 18, TypeScript. Server Actions for forms (not API routes).
  Deployed on Vercel Hobby (alma-ed-1.vercel.app). There's no CI. The Vercel preview build
  (`next build`, which typechecks) runs on every pushed branch.
- **Database**: Supabase Postgres through Prisma 5.22. Schema changes are **hand-written additive SQL**
  in `prisma/sql/`, which the owner runs in Supabase before merging. Never `prisma db push`.
- **Auth**: NextAuth v5 beta (`src/lib/auth.ts`), with Credentials (email + password) and Google.
  `User.role` is ADMIN / TEACHER / STUDENT. There is no parent role: parents use the student's login and
  get emails through `User.altEmails`.
- **Routing**: `src/middleware.ts` allow-lists public paths (`/`, `/login`, `/register`, …) and
  sends each role to its own section (`/admin`, `/teacher`, `/student`). Route groups: `(auth)`,
  `(dashboard)`.
- **Styling**: Tailwind 3 with design tokens (`ink`, `line`, `surface`, `canvas`, `primary-*`,
  `success`, `warning`) in `tailwind.config.*` / `globals.css`. UI primitives are in
  `src/components/ui/` (Card, Button variants, Table, Badge, EmptyState, icons). The admin look is calm
  and enterprise-style.
- **Email**: `src/lib/notify.ts` sends through the connected AlmaEd Gmail first, with Resend as
  fallback. Templates are in `src/lib/email-templates.ts`.
- **Tests**: `node:test` + tsx (`npm test`, `test/*.test.ts`), with pure functions tested without a DB.
- **Homepage today**: `src/app/page.tsx` plus `src/components/landing/*`. It's built around the
  free AI class demo (Almo).

## Protected – do not touch (WhatsApp integration)

The relay itself lives **outside this repo**: `~/almaed` (CRM_GoWa, Node/Express, `src/{server,relay,
outbox,reminders,groups,demos,people,redact,gowa,config}.js`). It runs with go-whatsapp-web-multidevice
and its own SQLite store, under launchd `com.almaed.app` / `com.almaed.gowa` (plus `com.almaed.awake`,
`com.almaed.backup`), with logs in `~/Library/Logs/almaed/`. **None of it is to be modified.**

In this repo, read-only for the whole project:

| Kind | Items |
|---|---|
| Files | `src/lib/wa-relay.ts`, `src/lib/wa-group-link.ts`, `src/lib/wa-tag.ts`, `src/lib/contact-filter.ts`, `src/lib/group-description.ts`, `src/lib/doubt-actions.ts`, `src/lib/demo.ts`, `src/app/(dashboard)/admin/students/parent-phone-form.tsx`, `src/app/(dashboard)/admin/batches/[id]/group-links-form.tsx`, `src/app/(dashboard)/admin/batches/[id]/existing-group-form.tsx` |
| WhatsApp-related parts of shared files (leave those blocks alone) | `admin/batches/actions.ts` (group create/link, `setWaReminders`), `admin/batches/[id]/page.tsx` (group status, reminders toggle), `admin/students/{actions,page,new/page}.tsx` (parent phone, waTag), `admin/demos/*` (demo WhatsApp fields), `admin/payments/page.tsx` (WhatsApp mention) |
| Route the relay calls | `src/app/api/cron/class-reminders/route.ts` (and `CRON_SECRET` auth), plus `.github/workflows/cron.yml` (its backup trigger) |
| Tables the relay reads/writes | `WaConversation`, `WaMessage` (relay-owned); `User`, `Batch`, `BatchStudent`, `Class`, `DoubtMessage`, `DemoClass`, `DemoTeacher`, `Resource` (shared: **no new columns**) |
| Relay columns | `User.waTag`, `User.parentPhone`, `User.phone`, `Batch.waReminders`, `Class.teacherWaRemindedAt`, `Class.lastCallWaAt`, `DemoClass.wa*`, `DoubtMessage` relay columns |
| Env vars | `WA_TEACHER_NUMBER`, `WA_STUDENT_NUMBER`, `CRON_SECRET`, `APP_URL` (repo secret); relay-side: `TEACHER_DEVICE_ID`, `DEFAULT_COUNTRY_CODE`, `GROUP_DESCRIPTIONS`, `NOTES_SLA_HOURS`, `REMINDER_GAP_HOURS`, `TEST_HOUR_IST`, `PORT` |
| SQL history | `prisma/sql/2026-09-24-doubts-whatsapp.sql`, `2026-09-26-*` (groups), `2026-09-27-parent-phone.sql`, `2026-10-06-batch-wa-reminders.sql`, `2026-10-10-demo-classes.sql`, `2026-10-25-two-minute-reminder.sql` |
| Shared code | `prisma/schema.prisma` existing models, `src/lib/auth.ts`, `src/lib/prisma.ts`, `src/middleware.ts` auth logic, `package.json` versions |
| Allowed exception (owner, 2026-11-09) | `src/middleware.ts` `publicPrefixes`: the public marketing paths only (`/programs/`, `/book`, `/diagnostic`, `/pricing`, `/teach`, and `/parent`, the parent portal, which has its own session; owner, 2026-11-10). Login and role checks stay untouched. |

Rules: new features go in **new files, new routes and new tables**. New alerts go by email or
`ALERT_WEBHOOK_URL`, never through the relay. Before each commit, `git diff --stat` must show no file
from the table above.

Already done before this rule existed: `Class.takenById` (2026-11-03) was added as a nullable column on
`Class`. It's additive and the relay doesn't select it, but it is a column on a shared table. Flagged
for the owner.

## Overlap with what already exists

| Feature | Already in AlmaED |
|---|---|
| 9 Mentor attendance | `Attendance` table: teacher Classes page and admin batch page (2026-11-08) |
| 8 Parent dashboard | Student dashboard shows upcoming classes, "Attended X of Y", badges, class rating |
| 12/14 Badges | `src/lib/badges.ts` (computed, no table) |
| 14 AI tutor, fractions | AI class (Fractions, Class 5) and Almo's Big Day games |
| 16 Progress reports | Admin → Reports: monthly, drafted in code, admin edits and emails (PR #140, open) |
| 4 Leads | `DemoClass` (relay reads it, so leads will be a **new** `Lead` table, not columns on it) |
| 7 Payments | `Payment`: tracked UPI with an "I've paid" flow, admin marks it paid |

## Phase 1 – Acquisition (build first, one commit per item)

- [x] **1. Marketing homepage**: hero with "Book a FREE Demo", trust strip (values from
  `src/config/site.ts`, placeholders like `XX+`, never invented numbers), how it works, mentor cards
  (first name + college + subjects only, from a data file), testimonials (data file, empty or placeholder
  until supplied), FAQ with JSON-LD, footer. Keeps the AI-class demo as a section.
- [x] **2. Program pages**: one data file defines class groups 3–5, 6–8, 9–10, 11–12 and programs JEE, NEET,
  IGCSE, IBDP, Boards, College. Each page gets unique meta, Open Graph tags and a pre-filled booking
  CTA. Also adds `sitemap.ts` and `robots.ts`.
- [x] **3. Booking flow** (`/book`): one question per screen (class → board → subjects → goal → parent name,
  WhatsApp number, city, preferred slot), with a progress bar, mobile-first layout, honeypot and per-IP
  rate limit (DB-based, no new service). Writes a new `Lead`.
- [x] **4. Leads CRM** (admin → Leads): pipeline new / contacted / demo scheduled / demo done / enrolled / lost,
  notes, filters, a `wa.me` link (a plain link, not the relay), counsellor assignment. New-lead alert by
  email (`LEAD_ALERT_EMAILS`) and/or `LEAD_WEBHOOK_URL`.
- [x] **5. Free diagnostic test** (`/diagnostic`): about 12 questions per class+subject, tagged Recall / Understanding /
  Application / Reasoning, with a timer and auto-scoring. Name + WhatsApp/email unlocks the report (overall,
  per-skill, strengths/gaps, suggested plan) with a shareable link, and the lead goes into the CRM. Questions
  come from an admin-editable bank (new tables), seeded with a few **sample** questions marked as samples.
- [x] **6. Pricing page** from `src/config/pricing.ts`: class band × 3/6/12 months, per-class price,
  classes a week, what's included, refund policy. **All prices and the policy are TODO placeholders**
  until the owner supplies them.
- [x] **7. Enrollments**: UPI only (no Razorpay, owner's call). Admin picks a plan when marking a payment
  paid, which creates a new `Enrollment` (plan, classes purchased, classes remaining). `Payment` is unchanged.

## Phase 2 – Retention

- [x] **8. Parent dashboard**: child profile(s) with siblings, upcoming classes, classes used/remaining,
  Sunday test score chart, topic mastery, mentor notes, reschedule/leave request, ticket, mentor-change
  request. *Siblings need a parent account that isn't a student, see question 2.*
- [x] **9. Mentor side**: attendance exists. Still to do: attendance decrements `Enrollment.classesRemaining`
  (new table), topics + notes per session (new `SessionLog` table), weekly test scores (new table).
- [x] **10. Admin**: enrollments, renewals due, tickets, mentor-change requests, refund calculation for unused
  classes (formula from the refund policy, TODO).
- [x] **11. Teach with AlmaED**: recruiting page + application form + hiring pipeline (applied / screened / demo /
  onboarded / rejected), in a new `MentorApplication` table.
- [x] **12. Referral program**: unique code per parent, tracked to enrollment, reward shown in the dashboard
  (reward amount TODO).

## Phase 3 – Product depth (plan only, not built yet)

- [ ] **13. In-house classroom**: video + collaborative whiteboard, sticker rewards, recording. Today's classes
  use Google Meet + YouTube recording. Free options to evaluate: Jitsi (self-host) or LiveKit
  (self-host) with tldraw/Excalidraw for the board.
- [~] **14. Student practice app**: lessons, drills, streaks, badges, leaderboards, contests. The AI tutor
  (fractions) and badges exist; streaks, leaderboards and contests come next.
- [ ] **15. Resource library**: worksheets by class/board/chapter, concept videos, puzzles, blog (MDX).
- [~] **16. AI-drafted weekly reports**: the monthly report exists (drafted in code, admin sends). Next steps:
  a weekly version, the mentor reviewing it (not admin), and optional Gemini wording.

## Decisions (owner, 2026-11-09)

1. **Build check**: nothing runs on the Mac. Each item is pushed to its branch, and its Vercel preview
   build (typecheck + `next build`) must pass before merge.
2. **Parent accounts (8, 12)** (owner, 2026-11-10): a separate parent portal. It has its own `parents` / `parent_children` tables and its own `/parent` section with a signed session cookie (`src/lib/parent-session.ts`). Parents sign in with a one-time emailed link. `User`, `auth.ts` and roles are untouched. Admin → Parents creates parents and links their children (siblings).
3. **Payments (7)**: no Razorpay. UPI only, as today. Admin creates the `Enrollment` (plan, classes
   purchased/remaining) when it marks the UPI payment paid.
4. **Homepage (1)**: a new marketing homepage, keeping the AI class demo as one section.

## Phase 1 status (2026-11-09)

All seven items are built on branch `feat/phase1` (one commit each), and the Vercel preview builds pass.
Before merging, run these in Supabase, in order: `prisma/sql/2026-11-09-leads.sql`,
`2026-11-09-diagnostic.sql`, `2026-11-09-enrollments.sql`. New tables only.

## Phase 2 status (2026-11-10)

Items 8–12 are built on branch `feat/phase2-parent-portal`. Before merging, run these in Supabase, in order (new
tables, plus columns only on AlmaED's own new `parents` and `leads` tables):
`2026-11-10-parent-portal.sql`, `2026-11-10-mentor-records.sql`, `2026-11-10-parent-requests.sql`,
`2026-11-10-mentor-applications.sql`, `2026-11-10-referrals.sql`.

TODO for the owner (Phase 2):
- Add parents in Admin → Parents and link their children. Each parent signs in at /parent with an emailed link.
- Referral reward (`REFERRAL_REWARD` in `src/lib/referral.ts`).
- Refund policy deductions. "Unused value" on Enrollments is before any deduction.
- Teach page: pay, expected hours and selection steps (`src/app/teach/page.tsx`, TODO).
- Optional: `REQUEST_ALERT_EMAILS` and `HIRING_ALERT_EMAILS` (both fall back to `LEAD_ALERT_EMAILS`).

## TODO for the owner (Phase 1)

- Trust-strip numbers (students taught, mentors, cities, rating).
- Mentor list: first name, college, subjects (with their consent).
- Testimonials (real, with permission).
- FAQ answers specific to AlmaED (fees, rescheduling, refunds).
- Prices for each class band × 3/6/12 months, classes a week, and what's included.
- Refund policy text.
- Lead alert recipients (`LEAD_ALERT_EMAILS` in Vercel env) and an optional `LEAD_WEBHOOK_URL`.
- Diagnostic questions: the 8 seeded Class 5 Maths questions are marked SAMPLE. Replace them, and
  add questions for the other classes and subjects (Admin → Diagnostic test). A class/subject with
  no questions offers a free demo instead.
- Prices go in `src/config/pricing.ts` (`PRICES`, `REFUND_POLICY`). The pricing page shows ₹XXX until then.
- Trust numbers, mentors and testimonials go in `src/config/site.ts`.
