# StudyAI V3 implementation and release audit

Audit date: 2026-11-28  
Repository: `Rihiii/Study-Ai`  
Pull request: #38  
Target architecture: independent `src-v3/` implementation  
Visual target: unified StudyAI green design, dark AI chat, host purple theme

## Decision

**Do not merge PR #38 into `main` yet.** The user has confirmed that the final app must use the independent `src-v3/` code architecture while keeping the StudyAI design language consistent. The `src/` implementation is a behavior/reference source only; its JSX, CSS, components, and hooks must not be copied into `src-v3/`.

The production entry point must remain unchanged until the independent V3 app is complete and verified. `index.html` still loads `src/main.jsx`; `v3.html` loads `src-v3/main.jsx` for preview only.

## Implementation completed in `src-v3/` on 2026-11-27

- Home dashboard now reads the authenticated user's question count, study records, daily goal, today's study count (Japan time), and cumulative accuracy from the V3 repositories.
- Question library routes now render an independently authored V3 screen:
  - question search and filters by category, difficulty, and type
  - manual registration and editing for written, explanation, single-choice, multiple-choice, and ordering questions
  - answer, explanation, required keywords, image URL, chapter, and difficulty fields
  - JSON bulk import with validation and a 300-question limit
  - bulk inserts use one repository insert request rather than a loop of individual writes
  - question deletion retains historical study records
- Study and weak-review routes now have a V3-authored session screen:
  - question counts up to 300
  - category, chapter, difficulty, and format filters
  - weak questions are prioritized in normal sessions; weak-only sessions filter the pool
  - single/multiple choice and ordering grading
  - unknown-answer action records an incorrect response
  - study records and per-question progress are saved
  - interrupted sessions are persisted locally and the navigation reminder is restored
  - ordering option shuffling now remaps correct indices, including duplicate option labels
- Added Node tests for session selection, filters, answer checks, progress updates, and ordering shuffle behavior.
- Python Lab is not included in the V3 home menu or route set.

## Important limitations still present

- The written/explanation grading currently uses normalized exact-answer comparison. AI-assisted equivalent-answer grading, calculation/unit equivalence, and robust keyword grading are not yet implemented in the V3 study screen.
- The question list currently has basic search/filter and CRUD, but still needs parity checks for legacy question JSON variants, pagination behavior, manual review flags, and full keyword-alias editing.
- The independent V3 AI question-generation screen is now implemented in `src-v3/`: it invokes the existing authenticated `studyai-gemini-assistant` Edge Function, accepts text plus up to three image/PDF/text attachments, previews generated drafts, and saves only selected questions through the V3 question repository. It has not yet passed an authenticated end-to-end test.
- V3 AI chat is now implemented as an independent screen with authenticated `studyai-chat` invocation, per-user message persistence in `chat_messages`, and session history. It has not yet passed an authenticated end-to-end test.
- Template library and MyPage remain placeholders.
- `src-v3/domain/templateQuestions.js` contains helper functions only; the independent V3 catalogue does not yet contain the 785 template questions.
- Host-only dashboard, purple host theme, account theme persistence, and user daily-goal editing are not yet implemented in the V3 pages.
- The V3 app is still preview-only through `v3.html`; the default production entry point has not been switched.

## Backend and data safety

- V3 uses its own repository layer under `src-v3/data/` and domain layer under `src-v3/domain/`.
- Existing Supabase user data is read/written through authenticated repositories with explicit `user_id` filters.
- No production migration or Edge Function deployment was performed during this work.
- All 14 historical Supabase migration SQL files deleted in the original PR diff were restored from `main` unchanged.
- The new AI-improvement migration and new Edge Function source still require independent compatibility review before deployment.
- A live Supabase Edge Function was inspected read-only to verify the existing AI generation contract. The V3 generator now invokes that existing function through the authenticated Supabase client; no production function or migration was deployed.

## Verification status

- Source files and route wiring were inspected after the edits, including the existing `studyai-chat` Edge Function contract (`message`, `conversation`, optional `studyContext`; returns `success`, `answer`, `generatedBy`).
- V3 chat history uses the existing `chat_messages` table shape (`user_id`, `role`, `content`, `metadata.session_id`) and retains explicit user scoping.
- Node tests were added, but they have **not** been executed in a local checkout.
- GitHub Actions runs on the branch are failing before any job steps are exposed; the job metadata has no step list and the available job-log endpoint returned no log. Therefore the reason is unresolved, and neither `npm test` nor `npm run build` can be claimed to pass.
- No authenticated end-to-end Supabase test has been completed for the new V3 screens.
- No physical iPhone/PWA test has been completed. Safe-area, keyboard open/close, scroll, bottom navigation, and all-screen layout behavior still require device verification.

## Required work before release

1. Complete the independent V3 template library and MyPage screens; perform authenticated end-to-end verification of both V3 AI chat and AI question generation.
2. Integrate authenticated AI explanation grading and equivalent-answer fallback into the V3 study flow.
3. Add full 785-question template data and verify category counts, unique IDs, answer/explanation content, and duplicate-add prevention.
4. Complete V1 data-shape parity tests for manual registration, JSON bulk import, question editing/deletion, and all question types.
5. Review all V3 repository contracts and the new migration/Edge Function contracts against the live Supabase project without deploying unreviewed changes.
6. Repair the GitHub Actions workflow execution so its steps run; pass `npm test` and `npm run build` on the final V3 head.
7. Reconcile the PR branch with current `main`; the branch is substantially diverged and GitHub has reported `mergeable: false`. Resolve conflicts without force-pushing.
8. Switch the production entry point to `src-v3/main.jsx` only after feature parity and automated verification are complete.
9. Test the deployed PWA on a real iPhone, including every scene, safe areas, keyboard transitions, scroll behavior, navigation, orientation, and background/foreground return.
10. Only after all checks pass, consider a reviewed merge and separate production deployment.



## AI question-generation usage policy (updated 2026-11-28)

- The user has explicitly removed the proposed per-user daily limit (including the previously discussed five-generations-per-day limit). Do not implement or display an individual daily generation counter or block generation based on a per-user daily count.
- Keep the existing server-side aggregate/provider safety controls and usage logging. These protect the shared service and cost envelope; they are not an individual daily quota.
- Continue to keep provider API keys in server-side Supabase Edge Function secrets. Do not expose provider secrets in V3 browser code.

## Safety rule

Keep PR #38 Draft and keep `main` unchanged until the independent V3 implementation and verification above are complete. Do not force-merge or deploy new Supabase migrations/functions to production as part of this source-only work.
