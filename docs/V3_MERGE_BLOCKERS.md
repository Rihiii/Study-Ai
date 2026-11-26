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

### 2. Some routes are still placeholders

In `src/App.jsx`, the current default route renderer uses `PlaceholderScreen` for routes not handled by the implemented screen branches. The placeholder component explicitly says the screen is still being built. The route metadata includes at least:

- `register` — question registration
- `bulk` — bulk question registration
- `aiGenerate` — AI question generation

These routes are not feature-complete and must not be counted as implemented merely because their route labels exist.

The V3 app does have implemented screen components for the home, question list, study, weak-question, AI chat, and MyPage paths; each still needs functional parity testing against the V1 reference.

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

A successful local or preview build does not prove feature parity, live backend compatibility, or iPhone PWA behavior. At the time of this audit, the PR head did not have a successful GitHub Actions PR workflow run available in the inspected status data. The Netlify deploy-preview status alone is not a substitute for the required checks.

## Required work before merge

1. Complete the missing registration, bulk-registration, and AI-question-generation screens and their end-to-end flows.
2. Recreate and validate all 785 V1 template questions (including category counts, unique IDs, answer/explanation data, and duplicate-add prevention).
3. Compare each implemented V3 feature against `docs/STUDYAI_V1_REFERENCE_SPEC.md`; record pass/fail evidence rather than relying on a feature list.
4. Confirm the 14 restored historical migration files remain unchanged; separately review the new migration for additive, non-destructive compatibility with the existing database. Audit the removed workflow and asset files.
5. Verify the new frontend's exact request/response contracts against the currently deployed Supabase Edge Functions before deploying or switching traffic.
6. Run automated tests and a production build on the final PR head.
7. Test the deployed PWA on a real iPhone: every screen, safe areas, keyboard open/close, chat composer, navigation, orientation, and return from background.
8. Only then mark the PR ready and merge.

## Safety rule

Until all required work above has evidence, keep PR #38 Draft and keep `main` unchanged. Do not force-merge or deploy the new Edge Functions/migrations to production.
