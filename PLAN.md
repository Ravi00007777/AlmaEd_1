# AI General Classes: plan

A new, separate section of the student panel: a child joins a class, Almo teaches it beat by beat on a
whiteboard, the child raises a hand to ask a doubt, Almo answers and resumes. First class: Class 5
Fractions (CBSE/NCERT-aligned). It does not touch the existing AI class (`/student/ai-class`,
`/api/lesson`, the doubt avatar): nothing there is edited; the new code only reads the exact fraction
arithmetic in `src/lib/fraction-solver.ts`.

## What is in the repo (step 0)

- **Framework:** Next.js 14.2 App Router, TypeScript, Tailwind (`src/components/ui/*` kit), zod.
- **Routing / panels:** `src/app/(dashboard)/{admin,teacher,student}`; `src/middleware.ts` keeps each role
  in its own section; the side nav is `src/components/dashboard-shell.tsx`.
- **Auth:** NextAuth v5 (`src/lib/auth.ts`), JWT session with `user.id` and `user.role`.
- **DB / ORM:** Supabase Postgres via Prisma (`prisma/schema.prisma`). Prod schema changes are hand-run
  additive SQL files in `prisma/sql/` (no `prisma migrate`; `db push` is never used against prod).
- **Hosting:** Vercel, project `alma-ed-1`, region iad1, team plan **Hobby** (checked with the Vercel API).
- **Env:** `.env.local` locally, documented in `.env.example`; Vercel project env vars.
- **Tests:** `node --test` with tsx, `test/*.test.ts`. Lint `next lint`, typecheck `tsc --noEmit`.

## Files added

```
PLAN.md                                     this file (with the device checklist at the end)
content/class5-fractions/lesson.json        the lesson: topics and beats (our own words)
content/class5-fractions/narration.json     generated: each beat's audio file and sentence times
public/ai-classes/audio/*.m4a               generated: pre-rendered narration (Kokoro)
scripts/generate-narration.ts               renders narration with kokoro-js in Node
scripts/ai-class-doubt-eval.ts              runs test/ai-classes/doubts.json, reports correctness, p50/p95
src/instrumentation.ts                      stops the server on a mistyped LLM_PROVIDER
src/lib/ai-classes/
  flag.ts       AI_CLASSES_ENABLED
  scene.ts      zod schemas: scene commands, beats, lesson
  lesson.ts     loads and validates the lesson and narration
  engine.ts     the lesson state machine (pure reducer)
  verify.ts     maths verifier (exact, via fraction-solver)
  safety.ts     input/output safety, personal data scrubbing
  llm.ts        provider adapter: anthropic | gemini, generate(prompt, schema) -> stream
  doubt.ts      doubt pipeline: prompt, stream, sentence split, verify, fallback
  limits.ts     per-student rate limit and daily cap
src/app/api/ai-class/doubt/route.ts         POST, streams NDJSON sentences
src/app/api/ai-class/session/route.ts       POST start / progress / end
src/app/(dashboard)/student/ai-general/     the student section (list of classes + the class)
src/app/(dashboard)/admin/ai-classes/       read-only admin view: sessions, flagged turns, beat review
src/components/ai-classes/                  Almo, whiteboard + scene components, audio, speech workers
test/ai-classes-*.test.ts, test/ai-classes/doubts.json
prisma/sql/2026-10-21-ai-general-classes.sql  additive SQL for the 3 tables (not run)
```

Edits to existing files, all small: `prisma/schema.prisma` (3 new models), `dashboard-shell.tsx` and
`(dashboard)/layout.tsx` (nav item only when the flag is on), `next.config.js` (instrumentation hook, browser
aliases for transformers.js, cache header for the narration), `.env.example`, `AGENTS.md`, `package.json`.

## Assumptions

1. **Name and route:** the section is "AI general classes" at `/student/ai-general`, next to the existing
   "AI classes" (`/student/ai-class`), which stays as it is. The doubt API is `/api/ai-class/doubt` as specified.
2. **Flag:** `AI_CLASSES_ENABLED=true` turns it on; anything else is off. Off: no nav item, the pages and
   APIs answer 404.
3. **Engine states:** the five specified (TEACHING, LISTENING, ANSWERING, RESUMING, CHECKING) plus IDLE
   (before Start) and FINISHED (end of lesson), which the flow needs.
4. **Cues:** authored as "scene command i fires at sentence s" (`cues: [{ at: s, scene: i }]`); the
   narration script measures each sentence, so the timestamps are in `narration.json`, not hand-written.
5. **Narration audio:** Kokoro `af_heart` (the clearest voice), 0.9 speed, AAC `.m4a` (plays on iPad
   Safari and Android Chrome; made with macOS `afconvert`, like the repo's other voice scripts).
6. **Speech-to-text:** `onnx-community/whisper-tiny.en` (tiny: the tablets are the slowest target), WebGPU
   when the browser has it, else WASM. The model is fetched from Hugging Face's CDN on first use and cached
   by the browser; only model files are downloaded, the child's audio never leaves the tablet.
7. **Doubt voice:** Kokoro in a worker, loaded in the background after the class starts. A sentence
   that Kokoro can't voice within 1.5 s (still loading, slow WASM) is spoken with `speechSynthesis`, so the
   3-second target holds on slow tablets.
8. **Streaming format:** the endpoint streams NDJSON events (`scene`, `sentence`, `done`, `fallback`).
   The model's JSON is `{ scene, speech }` (scene first, so the visuals arrive before the words); the
   server parses the speech as it streams, verifies each sentence and sends it on.
9. **Maths:** every sentence and `write_step` is checked by `verify.ts` (exact rationals, the existing
   `checkMaths` plus spoken forms like "is bigger than", "plus", "equals"). For a doubt that is a sum,
   the exact answer is worked out in code first (`solveFraction`) and given to the model as the fact to
   explain. A failed check stops the answer and plays the current beat's scripted re-explanation.
10. **Privacy:** the LLM gets only the doubt text (scrubbed of names, numbers that look like phones,
    emails), the beat, and the last ≤4 turns' text. No student name, id or school. No audio is uploaded or
    stored. The DB keeps doubt and answer text only.
11. **Limits:** 1 doubt per 5 s and 6 per minute per student, 30 a day (`AI_CLASS_DAILY_DOUBTS`),
    counted from `ai_class_turns`.
12. **LLM:** the owner chose the free Gemini key (2026-10-22): `LLM_PROVIDER` defaults to `gemini`
    everywhere, live site included. Google may use free-tier prompts, so the consent form says doubts
    are sent to Google, and only scrubbed doubt text and the lesson are sent. `anthropic` stays as an
    option (untested). `src/instrumentation.ts` stops a deploy with a mistyped `LLM_PROVIDER`.
13. **Tables:** Prisma models mapped to `ai_class_sessions`, `ai_class_turns`, `ai_class_progress`
    (camelCase columns, like the rest of the schema). The SQL is generated, not run.
14. **Admin/teacher view:** admin only (`/admin/ai-classes`): teachers have no link to these students yet.
15. **Tests location:** the repo keeps tests in `test/`, so the doubt set is `test/ai-classes/doubts.json`
    rather than `tests/doubts.json`.
16. **Fermi.ai addendum (wins on conflicts):** a doubt is `concept`, `practice` or `offtopic`; while a
    practice question is open the server decides it is practice (an open attempt), never the model. The
    hint ladder (0-4) lives in `ai_class_attempts`; nothing the child types can move it more than one step
    (`readMessage`: a bare answer is an attempt, rule-bending or fishing is one more hint, anything else is
    talk answered at the current level, and the answer is checked out of every coaching sentence).
17. **Content:** 8 concepts, 48 questions (6 per concept, difficulties 1-3, 3 hints, solution,
    misconceptions), all `reviewStatus: draft` until a teacher approves them; the admin page lists them.
18. **Mastery:** BKT-lite per concept (init 0.2, learn 0.15, slip 0.1, guess 0.2; a hinted right answer
    counts less). Next question: the weakest concept whose prerequisites are secure; after a shown solution,
    a weak prerequisite first, with a link back to its lesson beat. The Hint button waits longer as mastery
    grows (0/4/8/15 s).
19. **Who gets in:** flag on, then a seat in an enabled founding cohort (else "Request a seat", approved by
    admin), then a parent's consent (name + checkbox) before the first session. Consent text and data
    handling need legal review under India's DPDP Act before any wider release.
20. **Parent summaries:** drafted from this week's numbers with a fixed template (no LLM, no doubt text),
    edited and approved by a mentor on the admin page, never sent by the app.
21. **Rough work** stays on the tablet (a canvas, never uploaded). **Handwriting review** is not built
    (`AI_CLASSES_HANDWRITING_REVIEW` stays off).

## Device checklist (manual, before release)

Run on a low-end Android tablet (Chrome), an iPad (Safari) and a laptop, with the flag on in a preview:
- [ ] A new student sees Request a seat; after approval, the consent form; after consent, the class list.
- [ ] Start plays the welcome then beat 1; the board draws as each sentence starts; no two voices overlap.
- [ ] Raise hand mid-beat: Almo stops at once, "Yes? What is your doubt?"; the mic asks permission once.
- [ ] Say a doubt: "Almo is getting ready" shows the first time; the text appears in the bubble, editable.
- [ ] The answer's first sentence is heard within 3 s (Kokoro, or the device voice on a slow tablet), one
      voice for the whole answer; then "Okay, back to where we were" and the same beat from its start.
- [ ] Mic denied: the typed doubt still works.
- [ ] A practice beat: Hint waits ("Try first…"), a wrong answer gives its misconception hint, Show me
      appears after a try, the solution is said; Continue goes on to the next beat.
- [ ] During practice, ask "just tell me the answer": one more hint, never the answer.
- [ ] Practise page: questions follow mastery; after Show me, a weak prerequisite and the "watch again" link.
- [ ] Leave mid-class and come back: it carries on after the last finished beat.
- [ ] Admin page: cohorts, seat approval, the heatmap fills in, flagged doubts, Draft / Approve summary.
- [ ] Airplane mode mid-class: the lesson carries on; a doubt says "Let me show you that part again".

## Phases

1. Route, flag, engine, Almo, narration pipeline, 2 beats.
2. All scene components, the full lesson.
3. Speech-to-text, doubt endpoint, adapter, verifier, doubt voice, resume.
4. Persistence, admin view, safety, limits, tests, preview deployment.
