# EdTech Platform

Connects teachers (college students) with learners (school students, whose account is shared with their parent) for online classes, assignments, and tests. See `ARCHITECTURE.md` for the full design — this covers only what's built.

**How the site works for admin, teachers and students: see [`DOC.md`](DOC.md).**

**New here? Start with [How each feature works](#how-each-feature-works)** below: every feature, who uses it, where it is on the site, and which files, tables and scheduled jobs make it work.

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

Never run `db:push` against production. Production schema changes are additive SQL files in `prisma/sql/`, run once in Supabase (see "Database changes" below).

### Environment variables

See `.env.example` for the full list. Key ones:

- `DATABASE_URL` / `DIRECT_URL` — Supabase Postgres. `DATABASE_URL` must be the **pooled** connection string (port 6543, `pgbouncer=true`) — see `ARCHITECTURE.md`'s "Tech stack" section for why.
- `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` — for Storage uploads. The service-role key is server-only, never exposed to the client — keep it out of any `NEXT_PUBLIC_*` variable.
- `RESEND_API_KEY` / `EMAIL_FROM` — class reminder emails.
- `CRON_SECRET` — checked against the `Authorization` header on `/api/cron/*`, so only Vercel's scheduler (or you, manually, with the right header) can trigger reminders.
- `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` — used once by `npm run db:seed` to create the first admin account. Change the password after first login (there's no in-app password change yet — see `HANDOFF.md`).

Before deploying, create a public Supabase Storage bucket named `resources` (matches `RESOURCES_BUCKET` in `src/lib/supabase.ts`) — uploads will fail until it exists.

## How each feature works

A plain-language map of the site for anyone joining the project: what each feature does, who uses it, where it is on the site, and which files, tables and scheduled jobs make it work. For deeper design notes see `AGENTS.md` and `ARCHITECTURE.md`.

Live site: https://alma-ed-1.vercel.app. All times are IST.

### 1. The big picture

| Piece | What it is |
| --- | --- |
| Website | Next.js 14 (App Router) on Vercel. Pages are in `src/app`, shared logic in `src/lib`, UI pieces in `src/components`. Forms call Server Actions (`*-actions.ts`), not API routes. |
| Database | Postgres on Supabase, through Prisma (`prisma/schema.prisma`). |
| Logins | NextAuth with email + password (`src/lib/auth.ts`). Three roles: **Admin**, **Teacher**, **Student**. A student's login is shared with the parent; there is no separate parent account. `src/middleware.ts` keeps each role inside its own `/admin`, `/teacher` or `/student` pages. After 10 wrong passwords an email is locked out for 15 minutes (`src/lib/login-limit.ts`, table `login_attempts`). |
| Email | Sent from the connected AlmaED Gmail (`src/lib/notify.ts`), Resend as a fallback. All email wording is in `src/lib/email-templates.ts`. |
| WhatsApp relay | A separate app (`~/almaed`, the `CRM_GoWa` repo) running on the owner's Mac. It sends WhatsApp reminders and calls this site's reminder job. **Off-limits:** don't change its files, its route (`/api/cron/class-reminders`), its tables or the columns it reads. New work goes in new files and new tables. |
| AI | Google Gemini's free tier (`src/lib/ai-json.ts`, `src/lib/ai-classes/llm.ts`). Only lesson text and numbers are sent, never names or contact details. |

#### Scheduled jobs (what runs by itself)

| Job | Called by | What it does |
| --- | --- | --- |
| `/api/cron/class-reminders` | WhatsApp relay every minute; Supabase every 5 min, and `?only=last-call` every minute (GitHub every 30 min as a last backup) | The 30-minute "class soon" email to teacher and family, the 2-minute "starting now" email, demo-class reminders, and Google Calendar sync. Relay-owned: leave it alone. |
| `/api/cron/class-alerts` | Supabase every 5 min (GitHub every 30 min as backup) | Everything else that is automatic: 1-day / 1-hour / 10-minute class emails, low class-credit alerts to admin, fee reminders, Sunday weekly family email, AI revision questions, monthly AI report drafts (which now include the month's AI class reports), each teacher's monthly email (`src/lib/teacher-monthly.ts`, claimed in `app_settings` keys `teacherMonthly:<month>:<teacherId>`), and the morning missing-notes email to teachers. |
| `/api/cron/check-recordings` | GitHub every 30 min | Marks classes nobody streamed as Missing and flags recordings YouTube made Public. |

All three need the `Authorization: Bearer <CRON_SECRET>` header. GitHub's schedule is in
`.github/workflows/cron.yml`; Supabase's (pg_cron + pg_net, jobs named `almaed-*`) is set up by
`prisma/sql/2026-11-17-supabase-cron.sql`, which also shows how to see its runs or stop a job. With
Supabase calling the reminder route, the 30-minute and 2-minute emails go out even when the relay's
Mac is asleep; the WhatsApp reminders still need the Mac.

#### Database changes

Never run `prisma db push` against production. Every production change is a small, additive SQL
file in `prisma/sql/` (dated, e.g. `2026-11-13-polls.sql`), run once in Supabase, with the matching
model added to `schema.prisma`. New features get new tables rather than new columns on tables the
relay reads.

### 2. Classes and scheduling

| Feature | Who / where | How it works |
| --- | --- | --- |
| Batches | Admin → Batches | A batch = one teacher, one or more students, one Meet link. Weekly slots create the classes a few weeks ahead (`src/lib/weekly-classes.ts`). A batch can also follow a Google Sheet plan (`src/lib/schedule-sheet.ts`). |
| Co-teachers | Admin → a batch | Extra teachers who can see and teach the batch (`src/lib/co-teacher.ts`). |
| In-person classes | Admin → a batch | A class can have an address instead of a Meet link (`class_locations`). |
| Calendar | Admin → Calendar, Teacher → Calendar | Schedule, the default: the week as a list, each day in full with one row per class (time, batch, teacher, students, topic), so classes at the same time don't squeeze; plus day, week and month views laid out like Google Calendar (time grid, small month to jump to a date) of all classes and tests; on Admin → Calendar a click opens a class's details (the teacher and student emails its reminders go to; join, move, cancel), a click on an empty time adds a class, a class can be dragged to a new time (after a confirm), and admin can type a Google account to connect: every class is copied into its "AlmaED classes" calendar and its own events show beside the classes. That calendar works both ways: moving or deleting a class there moves or cancels it in AlmaEd within seconds, with the usual invite or cancellation to the teacher and students (`src/lib/google-pull.ts`). Signing in to the typed account with Google proves it's theirs; another account connects nothing. Each batch also has its own Google Calendar, and anyone can connect their own Google Calendar or download a `.ics` file (`src/lib/google-calendar.ts`, `src/lib/ics.ts`). Teachers who connect also allow free/busy: their Google busy times show on Teacher → Calendar and block moving a class onto them (`src/lib/google-busy.ts`, used by `blockedDay` in `src/lib/class-clash.ts`). |
| Teacher availability, leave, holidays | Teacher → Availability, Admin → Availability | Teachers mark weekly free hours and leave days; admin adds holidays. Classes can't be moved onto those days; admin can find who is free at a time (`src/lib/availability.ts`). Teachers' subjects (Admin → Teachers → a teacher, table `teacher_subjects`) let Availability find a free teacher for one subject (`src/lib/teacher-subjects.ts`). |
| Reschedule requests | Teacher → Reschedule (ask admin, see past requests, accept students'), Student home page; admin approves in Admin → Reschedules (the bell in admin's top bar shows how many requests are waiting and opens it) | Checked against clashes, leave and holidays before the class moves (`src/lib/reschedule.ts`, `reschedule-actions.ts`). A teacher's request goes to admin only (admins are emailed); a student's goes to their teacher and admin. Who may accept is `canDecide`; admin can send a student's moves to admin only (`app_settings` keys `reschedule.adminOnly:<studentId>`, `src/lib/reschedule-rules.ts`). |
| Extra class | Student of a 1:1 batch asks, teacher or admin approves | Picks one of the teacher's free hours and adds a one-off class (`src/lib/extra-class-actions.ts`). |
| Student cancels | Student, 1:1 batches, with admin's notice (12 hours by default) | Cancels the class and emails teacher and admin (`src/lib/cancel-class-action.ts`). Admin → Reschedules → Rules sets the notice, how far ahead classes can move, whether students may cancel at all, and whether a late cancellation is allowed using one class credit (`scheduleRules` in `src/lib/reschedule-rules.ts`, `app_settings` keys `schedule.*`). |
| Who took the class | Admin → a batch → Classes taken | Marks a stand-in teacher when someone else taught; pay then counts for them (`Class.takenById`). |
| Teacher restrictions | Admin → Teachers → What teachers can change | Switches: keep class times with admin, turn quizzes off, let teachers add class credits (`src/lib/teacher-restrictions.ts`). |
| Search | Admin, press ⌘K / Ctrl K | Finds students, teachers and batches. |
| Activity log | Admin → Activity | Who moved, cancelled, paid or changed what (`src/lib/activity.ts`). |

**When a class counts as finished:** admin marks it ended, or one hour after its start time
(`src/lib/class-status.ts`). Reports, pay, credits and ratings all use this rule.

### 3. During and after a class

| Feature | Who / where | How it works |
| --- | --- | --- |
| Start class and recording | Teacher → Classes | Opens Meet and creates an unlisted YouTube live video; the teacher streams the class from OBS into it. See "Class recordings" below for the one-time setup. Files: `src/lib/recordings.ts`, `src/lib/youtube.ts`, `src/lib/recording-status.ts`. |
| Recordings | Student → batch page, Admin → Recordings | Watch earlier classes inside the site (only the student, their teacher and admin). Admin also sees a **Not recorded** list of last week's online classes that were never started with recording. |
| Attendance | Teacher → Classes, Admin → a batch | Tick who came to each class of the last 7 days (`src/lib/attendance-actions.ts`). Families see "Attended X of Y". |
| Class notes | Teacher → Classes | Topic covered, homework and a note for the family (`class_notes`, `src/lib/class-note-actions.ts`). Shown on the student's home page. |
| Question bank and quiz report | Teacher → Quizzes | **Question bank**: every question from the teacher's earlier quizzes (archived batches too), searchable, tick and add to a new quiz; no new table, it reads `quizzes.questions`. Each quiz card shows who attempted, the average and **Most got wrong**: up to 3 questions with the lowest % right (`rightShare` in `src/lib/quiz.ts`). |
| Email families | Admin → Email | Admin writes one email and sends it to a batch's families, every active family (free trials left out) or every teacher. One copy per address, sent like every site email (Gmail, then Resend). Email only, nothing through WhatsApp. `src/app/(dashboard)/admin/email/`, template `announcement`. |
| Leads | Admin → Leads | Demo requests (`/book`) and free-trial sign-ups (`/register`) of the last 6 months in one list, with status (New, Contacted, Joined, Not interested), a follow-up date and a note per person, and a CSV download. A trial account in a batch shows as Joined. `src/lib/leads.ts`, table `lead_followups` (no relations). |
| Class reports | Admin → Class reports; Teacher → Classes | Each class with Meet notes audio, or Gemini notes the teacher pasted under the class (Paste Gemini notes, analysed at once), gets an AI report: summary, topics, questions, homework, engagement, and for the teacher what went well and what to try next class (`analyse` in `src/lib/meet-notes.ts`). The teacher is emailed their report once; admins get yesterday's reports in one email after 8 am IST (`src/lib/class-reports.ts`, cron class-alerts; claims in `class_alerts_sent` kinds `report`, `admin-report`). |
| AI settings | Admin → Class reports | Your own instructions for the class report, naming classes without a topic from their report (on by default), and sharing the report with the student as class notes when the teacher wrote none, which also makes revision questions (off by default). `src/lib/ai-settings.ts`, `app_settings` keys `ai.*`. |
| Class health | Admin → Class reports | Each AI report also gets a health score out of 100 and flags with a quote (`score`, `flags` in the analysis JSON); `band` in `src/lib/class-reports.ts` makes Critical / Review / Monitor / Healthy, and the page lists the worst first. Flags are for admin only. A Critical class emails admins at once (kind `critical`). |
| Flag review | Admin → Class reports → a report → Review | Like Wise: admin marks flags "Not true" (they stop counting towards the band and the scorecard), adds a note, and marks the report reviewed. Critical and Review reports not yet reviewed show as "To review". Stored as `review` in the analysis JSON, so a new report (more audio) starts unreviewed. |
| Teacher scorecards | Admin → Class reports (Teachers), Admin → Teachers → a teacher | Like Wise's tutor reports, from the last 30 days' class reports (`teacherScorecards`): average health, this week vs last (a trend only when it moved 5+), bands, % of classes the teacher joined the Meet within 2 minutes of the start, strongest and weakest of the AI's five measures (`measures`, 0-10: rapport, student talk time, clear explanation, checking understanding, aim and pacing), and the most common flag. |
| Teacher punctuality | Class reports, Admin → Analytics (On time %) | The Meet notes extension's first audio piece is when the teacher joined the Meet (`joinedAt` in the analysis); a report says "Teacher joined N min late", and Analytics shows each teacher's on time %. Only for classes the extension recorded. |
| Late-class alert | Email to admins | Online classes 5–30 minutes past their time with no "Start class and recording" (no `ClassRecording`) email admins once (`alertLateClasses`, cron class-alerts, kind `late`). Needs the cron every 5 minutes. |
| WhatsApp-stuck alert | Email to admins | When classes with "Send reminders" on started 5+ minutes ago with no WhatsApp reminder, or a teacher's doubt reply hasn't reached WhatsApp after 15 minutes, the relay is probably down: one email to admins with how to restart it, then quiet for 6 hours (`alertWhatsAppStuck`, cron class-alerts, app_settings `whatsappStuckAlertAt`). |
| Family class summary | Admin → Class reports (switch, off by default) | When on (`app_settings` key `email.familyClassSummary`), the family gets a short AI summary after each class report: what was taught, homework, how the child took part; never the teacher's tips or flags (kind `family-summary`). Turn on only with families' consent. |
| AI class summary (Meet notes) | Teacher → Classes | A Chrome extension in the teacher's browser (`extension/`, downloaded as `public/almaed-meet-notes.zip`) records the teacher's own microphone (paused while muted in Meet; the token is on Teacher → Classes and on Admin → Teachers → a teacher) and posts it in 1-minute pieces (a closed tab loses at most a minute) to `/api/meet-notes` with the teacher's token (`class_audio`). Twenty minutes after the last piece, cron class-alerts sends all of it to Gemini in one call (`analyse` with audio, newest 14 MB if longer), which writes a summary, topics, student questions, homework and engagement, shown under the class (`src/lib/meet-notes.ts`, `class_transcripts`); the audio is then deleted. On the free Gemini key Google may use what it is sent to improve its products. Rebuild the zip after changing `extension/`. |
| Missing-notes email | Automatic, each morning after 8 am | One email per teacher listing yesterday's classes still without notes (`src/lib/notes-nudge.ts`). |
| AI revision questions | Automatic | From a class's "Topic covered", Gemini makes 3–5 short questions with answers, shown under the notes (`src/lib/revision-cards.ts`, `revision_cards`). |
| Class rating | Student home page | "How was your class?" 1–5 stars after each class; only admin sees them (`ClassFeedback`). |
| Private student notes | Teacher / admin | Notes about a student that the family never sees (`student_notes`, `src/lib/student-note-actions.ts`). |

### 4. Learning tools

| Feature | Who / where | How it works |
| --- | --- | --- |
| Assignments and resources | Teacher → a batch | Files or the batch's Drive folder link; students see them on their batch page. |
| Homework submissions | Student → batch page, teacher marks | Student submits text or a photo; teacher gives marks and a comment (`src/lib/homework-actions.ts`). |
| Quizzes | Teacher → Quizzes, Student → Quizzes | Type questions or **Draft with AI** (`src/lib/ai-quiz.ts`), post to a batch; students attempt once and see their score (`src/lib/quiz.ts`). |
| OMR tests | Teacher posts, Student → `/student/omr/[id]` | Question paper is a link; teacher types the answer key; students fill a timed bubble sheet; marked JEE-style (`src/lib/omr.ts`, `omr_tests`, `omr_attempts`). |
| Doubts | Student ↔ teacher, on the batch page | Private chat per student. A photo of written work can be checked by AI and shown to the teacher first (`src/lib/doubts.ts`, `src/lib/work-check.ts`). The teacher's **Draft reply with AI** fills the message box with a suggested answer to edit and send (`src/lib/doubt-draft-action.ts`). |
| Batch discussion and polls | Batch page, bottom | Teacher posts updates, pins them, and asks polls; students vote once (`src/lib/batch-post-actions.ts`, `post_polls`, `poll_votes`). |
| Recorded courses | Admin → Courses, public `/courses`, Student → Courses | Lists of YouTube lessons, shown once published (`src/lib/course.ts`). |
| Lessons open one by one | Admin → Courses → a course → How lessons open | Like Wise's drip content: all at once (default), or each lesson opens when the student marks the one before done, optionally at least 1, 2, 3 or 7 days after. A locked lesson shows when it opens and can't be ticked (`lessonLocks` in `src/lib/course.ts`; app_settings `course.drip:<courseId>`). |
| Badges, leaderboard and levels | Student home page, points set in Admin → Students | Points for attending, quizzes, homework, posts and more; admin can change each activity's points (`src/lib/badges.ts`, `src/lib/leaderboard.ts`, `src/lib/leaderboard-points.ts`). |
| Certificates | `/certificate/[id]` | A printable completion certificate for a recorded course, once the student has marked every lesson done. |
| AI classes | Student → AI classes | A self-paced Class 5 Fractions class with an AI teacher, voice and doubts, and the "Almo's Big Day" game. Details in `AGENTS.md` ("AI classes", "Almo's Big Day"). |
| AI general classes | Student → AI general classes (off unless `AI_CLASSES_ENABLED=true`) | Separate self-paced classes with speech doubts and practice. Details in `AGENTS.md` and `PLAN.md`. |

### 5. Money

| Feature | Who / where | How it works |
| --- | --- | --- |
| Fee requests | Admin → Payments → Request a payment | Amount, optional discount ("10%" or "500") and optional due date. The parent is emailed with the UPI ID; it shows on their **Fees** page (`src/lib/upi.ts`, `src/lib/discount.ts`). |
| "I've paid" and receipts | Student → Fees, Admin → Payments | Parent taps **I've paid** (with UPI reference); admin checks the UPI app and presses **Mark received**; a receipt with address, GSTIN and footer opens (`src/lib/receipt-details.ts`). Paying happens outside the site. |
| Fee reminders | Automatic | Unpaid requests are re-emailed every 3 days, at most 3 times; with a due date, starting the day after it (`src/lib/fee-reminders.ts`). |
| Pay online (Razorpay) | Student → Fees | Like Wise's online payments: with `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` set, each pending fee gets "Pay ₹… online", which opens a Razorpay Payment Link (card, UPI, netbanking). Coming back signed as paid (`/api/razorpay/callback`) marks the fee received, with the Razorpay payment id as its reference; the optional webhook `/api/razorpay/webhook` (event `payment_link.paid`, `RAZORPAY_WEBHOOK_SECRET`) catches parents who close the page. `src/lib/razorpay.ts`. Hidden until the keys are set. |
| Class credits (prepaid packs) | Admin → Class credits (teachers too, if allowed) | Add a pack of N classes, or a minus number to take credits off (an adjustment: late cancellation, double class). Each ended class uses one, unless the credit rules skip classes the student was marked absent in or online classes nobody started (`creditRules`, `app_settings` keys `credits.*`). Admin is emailed when few are left, and the family too if that rule is on. History shows packs, adjustments, classes used and classes not charged (`src/lib/credits.ts`). |
| Teacher payouts | Admin → Payouts, Teacher → Earnings | Ended, not-cancelled classes per teacher in the month × their rate per class. Admin sets each rate, pays outside the site and presses **Mark paid**, which saves that month's count and amount. Classes with no attendance marked are flagged so a class that didn't happen can be cancelled before paying (`src/lib/payouts.ts`). |
| Finance | Admin → Finance | Fee collections and teacher payouts month by month (`src/lib/finance.ts`). |

### 6. Families and communication

| Feature | Who / where | How it works |
| --- | --- | --- |
| Class reminder emails | Automatic | 30 minutes and 2 minutes before (relay job), plus a day, an hour and 10 minutes before (class-alerts job). Families can turn the extra ones off on **Profile** (`email_optouts`). Teachers' 1-hour and 10-minute emails remind them to start with recording. |
| Push notifications | Student and teacher home pages → Get notifications on this device | Like Wise's push notifications, free (Web Push, `web-push`): the 30-minute class reminder (students tap to join the Meet, teachers go to their Classes page) and doubt messages (the student hears of the teacher's reply, the teacher of a new doubt). VAPID keys are made on first use in app_settings `push.vapid`; devices in `push_subscriptions` (`src/lib/push.ts`, `public/push-sw.js`). On iPhone the site must be added to the Home Screen first. |
| Welcome email | When a batch is created | To the family and the teacher; admin can add a note (Admin → Agreements). |
| Agreements | Admin → Agreements | Separate student and teacher agreements. Each person clicks "I agree" on their home page; a new version asks again. Also holds the cancellation policy shown in reminder emails (`src/lib/agreement-actions.ts`). |
| Welcome steps | Admin → Welcome steps | A short checklist new students and teachers tick off (`src/lib/onboarding-actions.ts`). |
| Student details | Student home page | School, class, board, parent's name (`src/lib/student-details-actions.ts`). |
| Time zones | Student → Profile (Student details) | Like Wise's time zone support: a student outside India picks their time zone; their home and batch pages and their reminder emails (30-minute, 2-minute, 1-day / 1-hour / 10-minute) also give the time there, e.g. "7:00 PM (IST), Sat, 8:30 am your time". A family email for several students only does when they share a zone. app_settings `timeZone:<userId>` (`src/lib/time-zone.ts`). WhatsApp reminders and teacher pages stay IST. |
| Families (siblings) | Admin → Students → Families, Student → Family | Admin links brothers and sisters; each child's login gets a Family page with the others' classes and fees, and one parent can mark a sibling's fee paid (`src/lib/family.ts`, `family_members`). |
| Weekly family email | Automatic, Sunday from 6 pm | The child's week: classes, attendance, what's next (`src/lib/weekly-digest.ts`). |
| Monthly reports | Admin → Reports | Built from attendance, quizzes and notes. **Draft with AI** or the automatic drafts made in the first week of the month (`src/lib/report-drafts.ts`); admin edits and sends to the family. Sent reports open as a page to read or save as PDF (`/report/<studentId>/<month>`), linked from the email, the student's home page and Admin → Reports. |
| Demo classes | Public `/book`, Admin → Demo classes | Visitors request a free demo at an open slot; admin is emailed, books it and marks it done (`src/lib/demo-slots.ts`, `src/lib/demo-request-actions.ts`). **Booking links** (Admin → Demo classes, tables `booking_links`, `booking_link_requests`): extra public pages `/book?link=<slug>` with their own title, length and host teachers; a request goes to one free host in turn, who is emailed without the family's contact details. |
| Home page | Public `/` | Written for parents. One main button, **Book a free demo** (`/book`), in the top bar, the hero, after "How it starts" and in Contact. A row of real numbers (students taught, classes held, average class rating), counted once a day and left out while too small (`src/lib/home-stats.ts`, tested; `home-stats-data.ts`); a sample parent's week to tap through (`src/components/landing/week-demo.tsx`); questions parents ask. Cards lift under a mouse; motion stops with reduced motion. |
| Free trial | Public `/register` | A 7-day student account that sees only the AI classes (`src/lib/trial.ts`). |

### 7. Admin overviews

| Page | What it shows |
| --- | --- |
| Admin home (Overview) | Upcoming classes by batch and the main counts. |
| Areas and their overviews | Admin works in areas (Schedule, People, Teaching, Money, Insights; `navByRole` in `src/lib/nav.ts`): inside one, the sidebar shows only its pages, and the top bar's Home and apps buttons switch areas. Each area opens on an Overview (`/admin/schedule`, `/admin/people`, `/admin/teaching`, `/admin/money`; Insights opens on Metrics): today's classes, classes waiting for attendance, requests and who is away; leads to call, students without a batch; reports to review, classes without notes or recordings, batches with nothing scheduled; overdue fees, parents who say they paid, low credits. On wide screens a page's name and main buttons sit in the top bar (`PageHeader`). Students, Teachers, Leads, Payments, Batches and Recordings have search, filters, sortable columns and pages (`src/lib/table-view.ts`). |
| Teacher and student overviews | Teacher and student home pages, Teacher → Classes, Student → Past classes | The same look as admin's areas: a row of numbers on the home page (teacher: classes today, next 7 days, notes to write, attendance to mark; student: classes in the next 7 days, attended in the last 30 days, quizzes to take, fees due), and a searchable, sortable class history of the last 12 months with pages: Teacher → Classes → All my past classes (attendance, notes, recording; notes filter) and Student → Past classes (present or absent, links to notes and recordings; attendance filter). |
| Teachers → a teacher | One teacher's classes taken and payouts month by month, with the same rules as Payouts. |
| Analytics | Teachers and students for a date range: classes, attendance, and per teacher notes written %, recorded % (online classes) and average class health. |
| Metrics | Growth, engagement, learning and fees, week by week (`src/lib/metrics.ts`). |

### 8. Is the website working? (daily check, about 5 minutes)

Anyone with access to Vercel, GitHub and Supabase can run this. Each step says what "good" looks like.

**1. The site opens.** Open https://alma-ed-1.vercel.app and https://alma-ed-1.vercel.app/login.
Good: both load. Then log in with a test admin, teacher and student account and open each home
page. Good: no error page, today's classes are listed.

**2. The latest code is live.** Vercel → project `alma-ed-1` → Deployments. Good: the top
Production deployment is **Ready** and its commit is the latest one on GitHub `main`. A red
**Error** means the last merge didn't go live; the site keeps running the previous version.

**3. The scheduled jobs ran.** Supabase runs them (pg_cron jobs `almaed-*`, set up by
`prisma/sql/2026-11-17-supabase-cron.sql`). Supabase → SQL Editor, run:

```sql
select j.jobname, d.status, count(*) as runs,
       max(d.start_time) at time zone 'Asia/Kolkata' as last_run_ist
from cron.job_run_details d join cron.job j using (jobid)
where d.start_time > now() - interval '24 hours' and j.jobname like 'almaed-%'
group by 1, 2 order by 1, 2;
```

Good: `almaed-class-alerts`, `almaed-class-reminders` and `almaed-last-call` show only `succeeded`,
each last run a few minutes ago. GitHub's `cron` workflow is only a backup (GitHub runs it every
few hours); a red run with `401` means its `CRON_SECRET` repo secret doesn't match the site's.

**4. Reminder emails went out.** Supabase → project → SQL Editor, run:

```sql
-- Classes of the last 24 hours: when each reminder was sent (IST). Empty columns = not sent.
select b.name as batch,
       c."scheduledAt" at time zone 'UTC' at time zone 'Asia/Kolkata' as class_time,
       c."reminderSentAt" at time zone 'UTC' at time zone 'Asia/Kolkata' as email_30_min,
       c."lastCallSentAt" at time zone 'UTC' at time zone 'Asia/Kolkata' as email_2_min,
       c."teacherWaRemindedAt" at time zone 'UTC' at time zone 'Asia/Kolkata' as whatsapp_30_min,
       c."lastCallWaAt" at time zone 'UTC' at time zone 'Asia/Kolkata' as whatsapp_2_min,
       b."waReminders" as whatsapp_on
from "Class" c join "Batch" b on b.id = c."batchId"
where c.status = 'SCHEDULED' and c."scheduledAt" between now() - interval '24 hours' and now()
order by c."scheduledAt";
```

Good: every row has `email_30_min` about 30 minutes before `class_time`, and `email_2_min` about 2
minutes before. Both empty → the jobs aren't running (step 3) or email isn't connected (step 6).
Where `whatsapp_on` is true, the WhatsApp columns should be filled too; both empty → the relay is
down (step 5).

**5. The WhatsApp relay is alive.** It runs on the free Oracle server `almaed-relay` (Hyderabad;
its public IP is on the instance's page in the Oracle Cloud console), as two systemd services:
`gowa` (the WhatsApp link) and `almaed` (the relay, `almaed` repo). From a computer with the SSH key
`almaed_oracle`: `ssh ubuntu@<IP> 'systemctl is-active gowa almaed; sudo journalctl -u almaed --since -1h --no-pager | tail'`.
Good: `active` twice and no repeated errors. You don't have to check by hand: when WhatsApp
reminders or doubt replies get stuck, admins get an email "WhatsApp messages are not going out".
If it's down: Oracle Cloud console → Compute → Instances → almaed-relay → Reboot. Some Wi‑Fi
networks block SSH; a phone hotspot works.

**6. No errors in the logs.** Vercel → `alma-ed-1` → Logs, filter Level = Error. The free (Hobby)
plan keeps only about the last hour, so check soon after a problem.
Good: nothing, or only one-off timeouts. Email problems show up as `Email to … failed` or `[email] not
sent`; if every email fails, press **Reconnect** (Google) on the admin Overview page.

**7. Admin pages that show problems.** Logged in as admin:
- **Recordings**: YouTube shows *Connected*; the *Not recorded* list shows classes teachers didn't
  record.
- **Payouts**: teachers with "no attendance" classes to check.
- **Payments**: requests waiting on "Parent says paid".

**If something is wrong**

| What you see | Likely cause | Fix |
| --- | --- | --- |
| Site doesn't load | Vercel outage or failed deploy | Vercel → Deployments; promote the last Ready one |
| No 30-minute emails | Jobs not running, or Google email disconnected | Step 3, then step 6 |
| No 2-minute emails | Supabase job `almaed-last-call` not running | Step 3 |
| No 1-hour / 10-minute emails, no morning notes email | Supabase job `almaed-class-alerts` not running | Step 3; if a job is missing or answers `401`, re-run `prisma/sql/2026-11-17-supabase-cron.sql` with the real `CRON_SECRET` |
| No WhatsApp messages, or the "WhatsApp messages are not going out" email | Relay server stopped, or the WhatsApp number logged out | Step 5 |
| AI revision questions or drafts missing | Gemini free quota used up, or no class notes written | Wait a day; check teachers write notes |
| A page errors after a merge | New table's SQL not run in Supabase | Run the matching file in `prisma/sql/` |

**For code changes:** `test/*.test.ts` hold the logic checks (pay, credits, OMR marking, finance,
calendar sync and more). Every pull request gets a Vercel preview build; merge only when it passes.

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
