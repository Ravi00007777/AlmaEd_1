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
src/instrumentation.ts                      refuses to start with LLM_PROVIDER=gemini in production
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
12. **Gemini guard:** `LLM_PROVIDER=gemini` with `NODE_ENV=production` throws at server start. Vercel
    preview deployments also run with `NODE_ENV=production`, so previews need `LLM_PROVIDER=anthropic`
    (the default).
13. **Tables:** Prisma models mapped to `ai_class_sessions`, `ai_class_turns`, `ai_class_progress`
    (camelCase columns, like the rest of the schema). The SQL is generated, not run.
14. **Admin/teacher view:** admin only (`/admin/ai-classes`): teachers have no link to these students yet.
15. **Tests location:** the repo keeps tests in `test/`, so the doubt set is `test/ai-classes/doubts.json`
    rather than `tests/doubts.json`.

## Phases

1. Route, flag, engine, Almo, narration pipeline, 2 beats.
2. All scene components, the full lesson.
3. Speech-to-text, doubt endpoint, adapter, verifier, doubt voice, resume.
4. Persistence, admin view, safety, limits, tests, preview deployment.
