# V3 merge-blocker audit

Audit date: 2026-11-26  
Repository: `Rihiii/Study-Ai`  
Pull request: #38  
Audited PR head after preservation commit: `e0885091b780ba42ea7757368ec044bea9376685`

## Decision

**Do not merge PR #38 into `main` yet.** This is based on source inspection, not on assumptions about the deployment.

The PR is currently open and Draft. GitHub reports `mergeable: false`. Its own description also says not to merge until feature parity, live Supabase/Edge Function compatibility, and iPhone PWA verification are complete.

## Verified findings

### 1. The production entry point in this branch points at the rebuilt app

- `index.html` loads `/src/main.jsx`.
- `src/main.jsx` loads `src/App.jsx` and `src/styles.css`.
- Therefore, merging this branch would make the rebuilt `src/App.jsx` the default application entry point, not merely add an isolated preview.

The separate `v3.html` entry point loads `src-v3/main.jsx`; it is a preview shell and is not the default entry point.

The isolated `src-v3` architecture preview is still only a shell: `src-v3/App.jsx` renders `HomePage` for the home route and sends every other declared route (list, study, weak, AI chat, registration, bulk import, templates, AI generation, and MyPage) to `PlaceholderPage`. Therefore, the dedicated V3 architecture itself is **not feature-complete**. The richer screens in `src/App.jsx` are a separate implementation and should not be confused with completed `src-v3` feature work. The PR currently changes the default app entry point to `src/App.jsx`, not to `src-v3`.

### 2. Question registration exists; AI question generation is missing

A more detailed inspection of `src/App.jsx` confirms that question registration and JSON bulk import are implemented inside `QuestionsScreen`:

- Manual registration supports category, chapter, difficulty, question type, question text, answer, options, explanation keywords, image URL, and explanation.
- Bulk registration accepts a JSON array and caps one import at 300 questions.
- The question list supports search/filter, edit, delete, and pagination.

Therefore, manual registration and JSON bulk import are **not** missing placeholder routes. They still need end-to-end parity tests, including all legacy data shapes and import validation.

The missing feature confirmed by the initial source inspection was the V1 AI question-generation screen/flow. On 2026-11-27, a new `src/AIQuestionGenerator.jsx` screen and isolated stylesheet were added, a `generateQuestionDrafts` adapter was added to `src/lib/aiRepository.js`, and the home menu now links to it. The adapter calls the existing deployed `studyai-gemini-assistant` function with `mode: "generate_questions"`.

The deployed Supabase project was inspected read-only: project `uoylsalfafjomrtgkzav` is healthy and `studyai-gemini-assistant` is ACTIVE at version 64. Its live code confirms the request fields `subject`, `topic`, `count` (1–5), `sourceText` (up to 12,000 characters), and `files` (up to three image/PDF payloads), and the response fields `success`, `questions`, and `generatedBy`. The new screen prepares TXT/MD/CSV files as text and images/PDFs as base64 attachments, validates the documented size limits, previews the generated questions, and saves selected questions through the existing question repository.

This is source-level integration only. A successful frontend build, automated test, and real authenticated end-to-end generation/save test have **not** yet been run. The AI generation feature therefore remains an unverified merge blocker; no Edge Function was deployed or changed.

The implemented home, question list, study, weak-question, AI chat, and MyPage paths still need functional parity testing against the V1 reference.

### 3. The template catalogue is incomplete

- `src/lib/templateCatalog.js` currently defines 25 starter questions.
- The V1 reference specification records a 785-question catalogue.
- Therefore, 760 catalogue questions remain to be recreated and validated before claiming template parity.

Python Lab is intentionally excluded from V3 by the user's instruction and is not a merge blocker.

### 4. Database and Edge Function rollout is not verified

- The branch adds new Edge Function source under `supabase/functions/studyai-*`.
- The branch adds `supabase/migrations/202611260001_create_ai_improvement_workflow.sql`.
- The deployment notes explicitly state that the new functions and migration have not been applied to the live Supabase project.
- Existing live Supabase data must be preserved. No production migration or function deployment should be attempted as part of this source-only audit.

The initial PR diff removed 14 migration files that exist on `main`. In a follow-up commit on the PR branch, all 14 historical migration SQL files were restored from `main` without changing their contents. This protects the repository's migration history in the current PR head. The new migration is still source-only and must be checked for additive compatibility before any production rollout. Removing SQL files from Git does not itself delete live database tables.

### 5. CI evidence is insufficient for merge approval

A successful local or preview build does not prove feature parity, live backend compatibility, or iPhone PWA behavior. The `StudyAI V3 checks` workflow has run on recent branch pushes, but the latest inspected run for the audit head concluded `failure`; its job metadata exposed no executed steps, and the failure reason was not available from the inspected job data. The automated build/test result is therefore unresolved and must not be described as passing. A deploy preview is not a substitute for the required checks.

## Required work before merge

1. Decide whether the production target is the `src/App.jsx` rebuilt app or the isolated `src-v3` architecture. If `src-v3` is the target, implement its placeholder routes rather than treating the separate `src/App.jsx` screens as V3 completion.
2. Build and test the newly added AI-question-generation screen/adapter in the actual production entry point, then run an authenticated end-to-end generation and save test against the existing deployed function. Do not deploy or modify the function as part of this frontend work. Manual and JSON bulk registration already exist but need end-to-end parity tests.
2. Recreate and validate all 785 V1 template questions (including category counts, unique IDs, answer/explanation data, and duplicate-add prevention).
3. Compare each implemented V3 feature against `docs/STUDYAI_V1_REFERENCE_SPEC.md`; record pass/fail evidence rather than relying on a feature list.
4. Confirm the 14 restored historical migration files remain unchanged; separately review the new migration for additive, non-destructive compatibility with the existing database. Audit the removed workflow and asset files.
5. Verify the new frontend's exact request/response contracts against the currently deployed Supabase Edge Functions before deploying or switching traffic.
6. Run automated tests and a production build on the final PR head.
7. Test the deployed PWA on a real iPhone: every screen, safe areas, keyboard open/close, chat composer, navigation, orientation, and return from background.
8. Only then mark the PR ready and merge.

## Safety rule

Until all required work above has evidence, keep PR #38 Draft and keep `main` unchanged. Do not force-merge or deploy the new Edge Functions/migrations to production.
