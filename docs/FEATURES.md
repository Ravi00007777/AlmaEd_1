# AlmaED: how each part works

A plain-language map of the site for anyone joining the project: what each feature does, who uses
it, where it is on the site, and which files, tables and scheduled jobs make it work. For setup and
commands see `README.md`; for deeper design notes see `AGENTS.md` and `ARCHITECTURE.md`.

Live site: https://alma-ed-1.vercel.app. All times are IST.

## 1. The big picture

| Piece | What it is |
| --- | --- |
| Website | Next.js 14 (App Router) on Vercel. Pages are in `src/app`, shared logic in `src/lib`, UI pieces in `src/components`. Forms call Server Actions (`*-actions.ts`), not API routes. |
| Database | Postgres on Supabase, through Prisma (`prisma/schema.prisma`). |
| Logins | NextAuth with email + password (`src/lib/auth.ts`). Three roles: **Admin**, **Teacher**, **Student**. A student's login is shared with the parent; there is no separate parent account. `src/middleware.ts` keeps each role inside its own `/admin`, `/teacher` or `/student` pages. |
| Email | Sent from the connected AlmaED Gmail (`src/lib/notify.ts`), Resend as a fallback. All email wording is in `src/lib/email-templates.ts`. |
| WhatsApp relay | A separate app (`~/almaed`, the `CRM_GoWa` repo) running on the owner's Mac. It sends WhatsApp reminders and calls this site's reminder job. **Off-limits:** don't change its files, its route (`/api/cron/class-reminders`), its tables or the columns it reads. New work goes in new files and new tables. |
| AI | Google Gemini's free tier (`src/lib/ai-json.ts`, `src/lib/ai-classes/llm.ts`). Only lesson text and numbers are sent, never names or contact details. |

### Scheduled jobs (what runs by itself)

| Job | Called by | What it does |
| --- | --- | --- |
| `/api/cron/class-reminders` | WhatsApp relay every minute (and GitHub every 30 min as backup) | The 30-minute "class soon" email to teacher and family, the 2-minute "starting now" email, demo-class reminders, and Google Calendar sync. Relay-owned: leave it alone. |
| `/api/cron/class-alerts` | cron-job.org every 5 min (to be set up), GitHub every 30 min as backup | Everything else that is automatic: 1-day / 1-hour / 10-minute class emails, low class-credit alerts to admin, fee reminders, Sunday weekly family email, AI revision questions, monthly AI report drafts, and the morning missing-notes email to teachers. |
| `/api/cron/check-recordings` | GitHub every 30 min | Marks classes nobody streamed as Missing and flags recordings YouTube made Public. |

All three need the `Authorization: Bearer <CRON_SECRET>` header. GitHub's schedule is in
`.github/workflows/cron.yml`. Because the relay runs on a Mac, the 2-minute email is only sent while
that Mac is awake and online.

### Database changes

Never run `prisma db push` against production. Every production change is a small, additive SQL
file in `prisma/sql/` (dated, e.g. `2026-11-13-polls.sql`), run once in Supabase, with the matching
model added to `schema.prisma`. New features get new tables rather than new columns on tables the
relay reads.

## 2. Classes and scheduling

| Feature | Who / where | How it works |
| --- | --- | --- |
| Batches | Admin → Batches | A batch = one teacher, one or more students, one Meet link. Weekly slots create the classes a few weeks ahead (`src/lib/weekly-classes.ts`). A batch can also follow a Google Sheet plan (`src/lib/schedule-sheet.ts`). |
| Co-teachers | Admin → a batch | Extra teachers who can see and teach the batch (`src/lib/co-teacher.ts`). |
| In-person classes | Admin → a batch | A class can have an address instead of a Meet link (`class_locations`). |
| Calendar | Admin → Calendar, Teacher → Calendar | Week view of all classes. Each batch also has its own Google Calendar, and anyone can connect their own Google Calendar or download a `.ics` file (`src/lib/google-calendar.ts`, `src/lib/ics.ts`). |
| Teacher availability, leave, holidays | Teacher → Availability, Admin → Availability | Teachers mark weekly free hours and leave days; admin adds holidays. Classes can't be moved onto those days; admin can find who is free at a time (`src/lib/availability.ts`). |
| Reschedule requests | Student / teacher ask, teacher or admin approves (Admin → Reschedules) | Checked against clashes, leave and holidays before the class moves (`src/lib/reschedule.ts`, `reschedule-actions.ts`). |
| Extra class | Student of a 1:1 batch asks, teacher or admin approves | Picks one of the teacher's free hours and adds a one-off class (`src/lib/extra-class-actions.ts`). |
| Student cancels | Student, 1:1 batches, at least 12 hours ahead | Cancels the class and emails teacher and admin (`src/lib/cancel-class-action.ts`). |
| Who took the class | Admin → a batch → Classes taken | Marks a stand-in teacher when someone else taught; pay then counts for them (`Class.takenById`). |
| Teacher restrictions | Admin → Teachers → What teachers can change | Switches: keep class times with admin, turn quizzes off, let teachers add class credits (`src/lib/teacher-restrictions.ts`). |
| Search | Admin, press ⌘K / Ctrl K | Finds students, teachers and batches. |
| Activity log | Admin → Activity | Who moved, cancelled, paid or changed what (`src/lib/activity.ts`). |

**When a class counts as finished:** admin marks it ended, or one hour after its start time
(`src/lib/class-status.ts`). Reports, pay, credits and ratings all use this rule.

## 3. During and after a class

| Feature | Who / where | How it works |
| --- | --- | --- |
| Start class and recording | Teacher → Classes | Opens Meet and creates an unlisted YouTube live video; the teacher streams the class from OBS into it. See README → "Class recordings" for the one-time setup. Files: `src/lib/recordings.ts`, `src/lib/youtube.ts`, `src/lib/recording-status.ts`. |
| Recordings | Student → batch page, Admin → Recordings | Watch earlier classes inside the site (only the student, their teacher and admin). Admin also sees a **Not recorded** list of last week's online classes that were never started with recording. |
| Attendance | Teacher → Classes, Admin → a batch | Tick who came to each class of the last 7 days (`src/lib/attendance-actions.ts`). Families see "Attended X of Y". |
| Class notes | Teacher → Classes | Topic covered, homework and a note for the family (`class_notes`, `src/lib/class-note-actions.ts`). Shown on the student's home page. |
| Missing-notes email | Automatic, each morning after 8 am | One email per teacher listing yesterday's classes still without notes (`src/lib/notes-nudge.ts`). |
| AI revision questions | Automatic | From a class's "Topic covered", Gemini makes 3–5 short questions with answers, shown under the notes (`src/lib/revision-cards.ts`, `revision_cards`). |
| Class rating | Student home page | "How was your class?" 1–5 stars after each class; only admin sees them (`ClassFeedback`). |
| Private student notes | Teacher / admin | Notes about a student that the family never sees (`student_notes`, `src/lib/student-note-actions.ts`). |

## 4. Learning tools

| Feature | Who / where | How it works |
| --- | --- | --- |
| Assignments and resources | Teacher → a batch | Files or the batch's Drive folder link; students see them on their batch page. |
| Homework submissions | Student → batch page, teacher marks | Student submits text or a photo; teacher gives marks and a comment (`src/lib/homework-actions.ts`). |
| Quizzes | Teacher → Quizzes, Student → Quizzes | Type questions or **Draft with AI** (`src/lib/ai-quiz.ts`), post to a batch; students attempt once and see their score (`src/lib/quiz.ts`). |
| OMR tests | Teacher posts, Student → `/student/omr/[id]` | Question paper is a link; teacher types the answer key; students fill a timed bubble sheet; marked JEE-style (`src/lib/omr.ts`, `omr_tests`, `omr_attempts`). |
| Doubts | Student ↔ teacher, on the batch page | Private chat per student. A photo of written work can be checked by AI and shown to the teacher first (`src/lib/doubts.ts`, `src/lib/work-check.ts`). |
| Batch discussion and polls | Batch page, bottom | Teacher posts updates, pins them, and asks polls; students vote once (`src/lib/batch-post-actions.ts`, `post_polls`, `poll_votes`). |
| Recorded courses | Admin → Courses, public `/courses`, Student → Courses | Lists of YouTube lessons, shown once published (`src/lib/course.ts`). |
| Badges, leaderboard and levels | Student home page, points set in Admin → Students | Points for attending, quizzes, homework, posts and more; admin can change each activity's points (`src/lib/badges.ts`, `src/lib/leaderboard.ts`, `src/lib/leaderboard-points.ts`). |
| Certificates | `/certificate/[id]` | A printable completion certificate for a recorded course, once the student has marked every lesson done. |
| AI classes | Student → AI classes | A self-paced Class 5 Fractions class with an AI teacher, voice and doubts, and the "Almo's Big Day" game. Details in `AGENTS.md` ("AI classes", "Almo's Big Day"). |
| AI general classes | Student → AI general classes (off unless `AI_CLASSES_ENABLED=true`) | Separate self-paced classes with speech doubts and practice. Details in `AGENTS.md` and `PLAN.md`. |

## 5. Money

| Feature | Who / where | How it works |
| --- | --- | --- |
| Fee requests | Admin → Payments → Request a payment | Amount, optional discount ("10%" or "500") and optional due date. The parent is emailed with the UPI ID; it shows on their **Fees** page (`src/lib/upi.ts`, `src/lib/discount.ts`). |
| "I've paid" and receipts | Student → Fees, Admin → Payments | Parent taps **I've paid** (with UPI reference); admin checks the UPI app and presses **Mark received**; a receipt with address, GSTIN and footer opens (`src/lib/receipt-details.ts`). Paying happens outside the site. |
| Fee reminders | Automatic | Unpaid requests are re-emailed every 3 days, at most 3 times; with a due date, starting the day after it (`src/lib/fee-reminders.ts`). |
| Class credits (prepaid packs) | Admin → Class credits (teachers too, if allowed) | Add a pack of N classes; each ended class uses one; admin is emailed when few are left. History shows every +pack and −class (`src/lib/credits.ts`). |
| Teacher payouts | Admin → Payouts, Teacher → Earnings | Ended, not-cancelled classes per teacher in the month × their rate per class. Admin sets each rate, pays outside the site and presses **Mark paid**, which saves that month's count and amount. Classes with no attendance marked are flagged so a class that didn't happen can be cancelled before paying (`src/lib/payouts.ts`). |
| Finance | Admin → Finance | Fee collections and teacher payouts month by month (`src/lib/finance.ts`). |

## 6. Families and communication

| Feature | Who / where | How it works |
| --- | --- | --- |
| Class reminder emails | Automatic | 30 minutes and 2 minutes before (relay job), plus a day, an hour and 10 minutes before (class-alerts job). Families can turn the extra ones off on **Profile** (`email_optouts`). Teachers' 1-hour and 10-minute emails remind them to start with recording. |
| Welcome email | When a batch is created | To the family and the teacher; admin can add a note (Admin → Agreements). |
| Agreements | Admin → Agreements | Separate student and teacher agreements. Each person clicks "I agree" on their home page; a new version asks again. Also holds the cancellation policy shown in reminder emails (`src/lib/agreement-actions.ts`). |
| Welcome steps | Admin → Welcome steps | A short checklist new students and teachers tick off (`src/lib/onboarding-actions.ts`). |
| Student details | Student home page | School, class, board, parent's name (`src/lib/student-details-actions.ts`). |
| Families (siblings) | Admin → Students → Families, Student → Family | Admin links brothers and sisters; each child's login gets a Family page with the others' classes and fees, and one parent can mark a sibling's fee paid (`src/lib/family.ts`, `family_members`). |
| Weekly family email | Automatic, Sunday from 6 pm | The child's week: classes, attendance, what's next (`src/lib/weekly-digest.ts`). |
| Monthly reports | Admin → Reports | Built from attendance, quizzes and notes. **Draft with AI** or the automatic drafts made in the first week of the month (`src/lib/report-drafts.ts`); admin edits and sends to the family. |
| Demo classes | Public `/book`, Admin → Demo classes | Visitors request a free demo at an open slot; admin is emailed, books it and marks it done (`src/lib/demo-slots.ts`, `src/lib/demo-request-actions.ts`). |
| Free trial | Public `/register` | A 7-day student account that sees only the AI classes (`src/lib/trial.ts`). |

## 7. Admin overviews

| Page | What it shows |
| --- | --- |
| Admin home (Overview) | Upcoming classes by batch and the main counts. |
| Teachers → a teacher | One teacher's classes taken and payouts month by month, with the same rules as Payouts. |
| Analytics | Teachers and students for a date range: classes, attendance. |
| Metrics | Growth, engagement, learning and fees, week by week (`src/lib/metrics.ts`). |

## 8. Checking that it all works

- Site up: open https://alma-ed-1.vercel.app.
- Jobs ran: GitHub → Actions → `cron` shows a green run every 30 minutes.
- Reminders sent: each `Class` row has `reminderSentAt` (30-minute email) and `lastCallSentAt`
  (2-minute email).
- Relay alive: on the Mac, `curl localhost:8080/health` returns `{"ok":true}`. Keep the Mac plugged
  in with the lid open, or the 2-minute emails stop.
- Tests: `test/*.test.ts` hold the pure logic checks (pay, credits, OMR marking, finance, calendar
  sync plan and more). New changes are checked on the Vercel preview of each pull request before
  merging.
