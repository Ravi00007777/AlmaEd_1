# How AlmaED works: admin, teacher and student

This explains the website from each person's side: what they see, what they do every day, and
what happens on its own. Menu names are written exactly as they appear on the left of the screen
(or under the menu button on a phone). For the technical side (files, tables, jobs) see
`README.md`.

Website: https://alma-ed-1.vercel.app. All times are India time (IST).

## Who is who

| Person | How they get an account | What they mainly do |
| --- | --- | --- |
| **Admin** (AlmaED team) | Created once when the site was set up | Sets up teachers, students and batches, handles fees and teacher pay, keeps an eye on everything. |
| **Teacher** | Admin adds them (Teachers page). There is no public teacher sign-up. | Teaches classes on Google Meet, marks attendance, writes class notes, sets quizzes and homework. |
| **Student and parent** | Admin adds them (Students page). They share **one** login. | Joins classes, does homework and quizzes, pays fees, rates classes. |
| **Visitor** | No account | Books a free demo class at `/book`, browses courses at `/courses`, or takes a 7-day free trial of the AI classes at `/register`. |

A **batch** is the centre of everything: one teacher, one or more students, one Google Meet link,
and a weekly timetable. Classes are created from the batch's weekly times a few weeks ahead.

## How a normal week flows

1. **Admin** creates a batch (teacher + students + weekly times). Welcome emails go to the family
   and the teacher, and the classes appear in everyone's calendar.
2. **Before each class**, reminder emails go out by themselves (a day, an hour, 30 minutes,
   10 minutes and 2 minutes before), plus WhatsApp reminders on batches that have them.
3. **The teacher** starts the class from the site with **Start class and recording**, teaches on
   Meet and streams it from OBS so it is recorded.
4. **After the class**, the teacher marks attendance and writes class notes. AI turns the notes into
   revision questions for the student. The student rates the class.
5. **Every Sunday evening** the family gets an email about the child's week.
6. **Each month**, admin sends progress reports, requests fees, and pays teachers for the classes
   they took.

---

## Admin side

Admin sees everything and is the only one who handles money.

### Setting up (once, or when someone joins)

| Task | Where | What happens |
| --- | --- | --- |
| Add a teacher | **Teachers** | Creates their login. **Teachers → What teachers can change** sets whether they can move class times, use quizzes, or add class credits. Open a teacher to set their **Subjects**; **Availability** can then find a free teacher for a subject. |
| Add a student | **Students** → Add (or import a CSV) | Creates the family's login. |
| Link brothers and sisters | **Students → Families** | Each child's login then shows a **Family** page with the other children's classes and fees. |
| Create a batch | **Batches** → New | Pick the teacher, students, Meet link and weekly times. Classes are created for the next few weeks. Welcome emails go out. |
| Change a batch | **Batches** → open one | Add a co-teacher, give a class an in-person address, move or cancel a class, mark who actually taught a class, turn WhatsApp reminders on or off. |
| Agreements | **Agreements** | Write the student agreement and the teacher agreement. Everyone clicks "I agree" on their home page; changing it asks them again. Also holds the cancellation policy shown in reminder emails and a note for the welcome email. |
| Welcome steps | **Welcome steps** | A short checklist new students and teachers tick off on their first visit. |
| Holidays | **Availability** | Holidays block classes on those days. Also shows which teachers are free at a given time. |
| UPI and receipts | **Payments** (top cards) | Your UPI ID (shown to parents), and the address, GSTIN and footer printed on receipts. |
| Teacher pay rates | **Teacher payouts** | Each teacher's pay per class, in rupees. |
| YouTube for recordings | **Recordings** → Connect | Connect the AlmaED YouTube channel once. |
| Google Calendar and email | **Overview** → Connect Google Calendar | Connect the AlmaED Google account once; all site emails are then sent from it. |

### Every day or week

| Task | Where | What happens |
| --- | --- | --- |
| See what's coming | **Overview**, **Calendar** | Upcoming classes by batch; a week view of all classes. Press ⌘K (Ctrl K) anywhere to find a student, teacher or batch. |
| Approve requests | **Reschedules** | Requests to move a class and students' requests for an extra class. In a one-to-one batch, when the teacher and student agree (one asks, the other accepts) the class moves by itself; group batches need you. **Students whose moves you approve** sends every request for a chosen student to you instead. **Rules for moving and cancelling** set how many hours' notice is needed, how far ahead a class can move, whether students may cancel their own classes, whether a late cancellation is allowed using one class credit, and after how many minutes you're told a class hasn't been started. |
| Follow up leads | **Leads** | Everyone who asked for a demo or took the free trial. Set New / Contacted / Joined / Not interested, a follow-up date and a note; **Follow up today** lists who to call. Download as CSV. |
| Demo requests | **Demo classes** | Requests from the public `/book` page arrive here (you're emailed too). Book the demo, then mark the request done. **Booking links** there make extra booking pages (for example a 30-minute parent consultation) with their own teachers; each request goes to one of them in turn. |
| Email everyone | **Email** | Write one message and send it to one batch's families, every family, or every teacher (for example a holiday notice). |
| Ask for fees | **Payments → Request a payment** | Amount, optional discount ("10%" or "500"), optional due date. The parent is emailed with the UPI ID and reminded every 3 days, at most 3 times. |
| Confirm a fee | **Payments** | When the parent taps "I've paid", the row says *Parent says paid*. Check your UPI app, then press **Mark received**. The parent can then open a receipt. |
| Prepaid classes | **Class credits** | Add a pack (for example 12 classes), or a minus number to take credits off (for example −1 for a late cancellation). Each finished class uses one. **Credit rules** decide whether a class the student was marked absent in, or an online class the teacher never started, uses a credit, and whether the family also gets a renewal email when only a few are left (you always do). |
| Read class reports | **Class reports** | An AI report of each class that has Meet notes or pasted Gemini notes: what was taught, the student's questions and part, and what the teacher can improve. Each class gets a health score out of 100 and a label (Critical, Review, Monitor, Healthy), worst first, with any problems and the words from the class that show them. Yesterday's come by email each morning; a Critical class is emailed straight away. A switch at the bottom emails families a short summary of each class (turn on only once families agree). **AI settings** there: add your own instructions for the report, name classes from their report, and share the report with the student as class notes (with revision questions) when the teacher wrote none. |
| Late classes | Email | If an online class is 5 minutes (or the minutes you set in Reschedules → Rules) past its time and the teacher hasn't pressed **Start class and recording**, you're emailed so you can call them. |
| Check recordings | **Recordings** | Every recorded class and its status, plus a **Not recorded** list of last week's online classes nobody recorded. |
| Who did what | **Activity** | Every class move, cancellation, payment and payout, with who made it. |

### Every month

| Task | Where | What happens |
| --- | --- | --- |
| Progress reports | **Reports** | One per student, built from attendance, quizzes, class notes and the month's AI class reports (from Gemini notes or the Meet notes extension). AI drafts are made automatically in the first week; or press **Draft with AI**. Edit, then send to the family. A sent report opens as a page the family can save as a PDF. |
| Pay teachers | **Teacher payouts** | Classes each teacher took this month × their rate. Classes marked "no attendance" are flagged: cancel any that didn't happen. Pay outside the site, then press **Mark paid**. |
| See the numbers | **Finance**, **Metrics**, **Analytics** | Fees collected and payouts by month; weekly growth and engagement; teachers and students over a date range (for each teacher: rating, attendance, how often they write notes, how many online classes were recorded, and average class health). **Teachers → a teacher** shows one teacher's classes and pay by month. |
| Leaderboard points | **Students → Leaderboard points** | How many points each activity is worth. |

### Courses and AI classes

- **Courses**: build recorded courses from YouTube videos and publish them. They show on the public
  `/courses` page and on students' **Courses** page.
- **AI general classes**: manage who has a seat in the self-paced AI classes.

---

## Teacher side

A teacher sees only their own batches and students, never fees or other teachers' pay.

### First time

1. Tick the **welcome steps** and agree to the **teacher agreement** on the home page (**My batches**).
2. **Classes → My OBS setup**: copy the stream settings into OBS (one time). **Test my setup**
   checks it works.
3. **Availability**: set your weekly free hours. **Profile**: your details and email choices.
4. Optional: connect your own Google Calendar from the home page.

### For every class

| When | What to do | Where |
| --- | --- | --- |
| A day / an hour / 10 min before | You get reminder emails with the Meet link (the 1-hour and 10-minute ones remind you to record). | Email |
| At class time | Press **Start class and recording**: Meet opens and the recording is set up. Press *Start Streaming* in OBS. | **Classes → Today and this week** |
| Right after | Tick who came and press **Save attendance**. Fill in **Topic covered**, **Homework** and a **Note for the family**. | **Classes → Attendance** |
| Next morning | If you forgot the notes, an email lists yesterday's classes still missing them. | Email |
| First week of the month | An email with your last month: classes, attendance, notes written, recordings, rating, class health, and what went well and what to work on from your class reports. | Email |

Why the notes matter: families see them, students get AI revision questions from them, and they go
into the monthly report.

### Other things a teacher does

| Task | Where |
| --- | --- |
| Share assignments; mark homework (marks out of a total, and a comment) | **My batches** → open a batch |
| Answer students' private doubts (a photo of their work can be checked by AI first). **Draft reply with AI** writes a suggested answer into the box for you to edit and send | Batch page → **Doubts** |
| Post updates to the whole batch, pin them, ask a poll | Batch page → discussion at the bottom |
| Make a quiz (type it or **Draft with AI**) or an OMR test (link the paper, type the answer key) and post it to a batch | **Quizzes** |
| Reuse old questions: open **Question bank**, search, tick and add them to the new quiz. Each quiz shows the questions most students got wrong | **Quizzes** |
| Accept or decline students' requests to move a class or add an extra class. When you ask to move a one-to-one class, the student accepts it and it moves (unless admin approves that student's moves) | **Classes** (top) |
| Sync with Google Calendar: your classes go into an "AlmaED classes" calendar, and times you're busy in Google show on your AlmaED calendar, so no class is moved onto them. Only busy or free is seen, never your event details | **Calendar** (or home page) |
| Add leave days | **Availability** |
| Add class credits for your students, or take one off (only if admin allowed it) | **My batches → Class credits** |
| See classes taught and pay per month | **Earnings** |
| Get AI notes of each class: in Meet click **Take notes** (Gemini) at the start and Google emails the notes after class. Or install the AlmaED Meet notes extension once (steps and token on the page); captions are saved during class and a summary appears under the class about 30 minutes later | **Classes → Meet notes** |
| Get a class report with tips to teach better: under the class, **Paste Gemini notes** (from the notes Google emails you) and press **Make class report**; it's also emailed to you. Classes with the Meet notes extension get it by themselves | **Classes → Attendance** |
| Watch your recorded classes | **Classes → Recordings** |

---

## Student and parent side

The student and parent share one login. Everything below works on a phone.

### First time

1. Tick the **welcome steps**, agree to the **agreement**, and fill in school, class and board
   when asked, all on the home page (**My classes**).
2. Optional: **Add to Google Calendar** or **Download calendar** on a batch page, or connect your
   Google Calendar from the home page.

### Every class

| When | What happens / what to do |
| --- | --- |
| Before class | Reminder emails with the Meet link (a day, an hour, 30, 10 and 2 minutes before). The extra ones can be turned off on **Profile**; the 30-minute one always comes. |
| Joining | The **Next class** card at the top of **My classes** has a one-tap **Join class** button. |
| After class | The teacher's notes appear on the home page, with AI revision questions ("Revise: 4 quick questions"). A "How was your class?" card asks for a star rating. |

### Other things a student or parent does

| Task | Where |
| --- | --- |
| Ask to move a class, cancel a one-to-one class (at least 12 hours ahead), or ask for an extra class. When the teacher asks to move a class, accept or decline it here | **My classes** |
| See assignments, submit homework (text or a photo), see marks | **My classes** → open a batch |
| Ask the teacher a private doubt | Batch page → **Doubts** |
| Read batch updates and vote in polls | Batch page → discussion |
| Watch recordings of earlier classes | Batch page → **Recordings** |
| Take quizzes and OMR tests | **Quizzes** |
| Pay fees: open a request, pay by UPI, tap **I've paid** (add the UPI reference if you have it), open the receipt once admin confirms | **Fees** |
| See prepaid classes left and the credit history | **Fees** |
| See brothers' and sisters' classes and fees (if admin linked them) | **Family** link on the home page |
| Read past progress reports and save them as PDF | **Progress reports** on the home page |
| Badges, points, level and leaderboard | Home page |
| Recorded courses (and a certificate when every lesson is done) | **Courses** |
| AI classes with an AI teacher (Class 5 Fractions, "Almo's Big Day") | **AI classes** |

### Emails a family gets

- Welcome email when the batch starts.
- Class reminders (see above).
- Fee requests and up to 3 reminders until paid.
- Every Sunday evening: the child's week (classes, attendance, what's next).
- Monthly progress report, when admin sends it.
- A short AI summary after each class, if admin has turned it on.

---

## What runs by itself (nobody has to press anything)

| What | When |
| --- | --- |
| Class reminder emails | 1 day, 1 hour, 30 minutes, 10 minutes and 2 minutes before each class |
| WhatsApp reminders | Before classes, on batches that have them turned on |
| Calendar updates | When classes are added, moved or cancelled |
| Fee reminders | Every 3 days, at most 3 times, until the parent says they paid |
| Low class-credit alert to admin (and the family, if admin turned that on) | When a prepaid pack is nearly used up |
| AI revision questions | Shortly after a teacher writes class notes |
| Missing-notes email to teachers | Each morning, for yesterday's classes without notes |
| Weekly family email | Sunday evening |
| Monthly AI report drafts | First week of each month |
| Teachers' monthly email | First week of each month, after 8 am |
| Recording check | Every 30 minutes: classes nobody streamed are marked Missing |
| Late-class email to admin | 5 minutes after an online class should have started, if nobody pressed Start class |

These run from the database's own scheduler (Supabase) every few minutes, so they keep going when the office Mac is off; only the WhatsApp messages need that Mac awake.

To check that all of this is actually working, follow **README.md → "Is the website working?"**.
