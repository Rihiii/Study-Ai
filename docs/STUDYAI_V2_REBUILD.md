# StudyAI V2 rebuild

## Non-negotiable migration rules

- Keep the current `main` branch deployable and unchanged during the rebuild.
- Build V2 on `rebuild/studyai-v2-feature-parity`.
- Do not drop, rename, truncate, or recreate existing Supabase tables or RPCs as part of the frontend rewrite.
- Preserve existing user data and authentication identity. V2 must use the existing Supabase project and compatible schemas.
- Do not switch production traffic until feature parity, build checks, and device verification pass.
- No layout correction constants or global CSS rules that couple unrelated screens.

## Current production baseline

- React 19 + Vite 8 + Supabase JS + Cloudflare Pages PWA.
- Existing production baseline at start of V2 work: `806950d86d3dd66344361096f179fe84db1a9e6d`.
- Main application currently concentrates routing, global state, portals, and self-development logic in a very large `src/App.jsx`; global styling is concentrated in a very large `src/App.css`. ChatAI also contains a large amount of UI and behavior in one component.
- The current implementation remains the behavior reference until each replacement is verified.

## Feature parity checklist

### App shell and identity
- [ ] Supabase authentication and session restoration
- [ ] Host-account role and host-only pages/actions
- [ ] Account-specific theme behavior and dark mode
- [ ] PWA install/standalone behavior, portrait experience, iOS safe areas
- [ ] Stable bottom navigation on every route and during keyboard open/close
- [ ] Responsive layout for narrow iPhones (including 320px-wide screens)

### Questions and study
- [ ] Manual question registration and editing
- [ ] Bulk question registration
- [ ] Question list, search, category/chapter/difficulty/type filters
- [ ] Weak-question list and weakness prioritization
- [ ] Template questions and all existing template datasets
- [ ] Study sessions and question-count choices (5/10/20/30/50/100 and existing supported maximums)
- [ ] Written, single-choice, multiple-choice, ordering, and explanation question types
- [ ] "わからない" records an incorrect/blank response without AI grading
- [ ] Answer checking, equivalent-answer grading, explanations, and study history
- [ ] Session interruption/resume and incomplete-session indicator
- [ ] Daily goal and home statistics

### AI and development
- [ ] AI chat, history, message persistence, and memory
- [ ] @ shortcuts and shortcut visibility controls
- [ ] Thinking/status display and streaming/loading states
- [ ] Provider routing/fallback across Gemini, Groq, and Cloudflare Workers AI
- [ ] Question generation and source-based question generation
- [ ] AI grading fallback and failure handling
- [ ] Host AI usage history, account/provider attribution, filters
- [ ] AI reports and self-development observations/proposals/code drafts
- [ ] Python Lab and capability development center

### Data and operations
- [ ] Preserve existing Supabase tables, columns, policies, and RPC contracts
- [ ] Preserve existing user rows and storage objects
- [ ] Preserve API usage logs and account attribution
- [ ] Confirm no accidental duplicate writes or changed RLS behavior
- [ ] Build, lint, PWA output, and deployment checks

## V2 architecture direction

1. **App shell**: one viewport-aware shell owns safe-area handling and the bottom navigation. Screens do not position or transform the global navigation.
2. **Routing**: explicit route/page registry; screen-local state stays inside each screen.
3. **Design system**: tokens for spacing, colors, typography, elevation, and motion. Avoid global selectors tied to page content.
4. **Feature modules**: auth, questions, study, weak questions, templates, AI chat, AI generation, usage/admin, self-development, Python Lab.
5. **Data layer**: typed-by-contract Supabase service modules. Components call services rather than embedding database logic.
6. **AI gateway**: one provider interface with explicit timeouts, validation, retry/fallback policy, and structured error reporting.
7. **Verification**: parity tests for each existing feature plus iOS viewport/keyboard/navigation scenarios.

## Migration sequence

1. Inventory existing UI behavior, database contracts, environment variables, and PWA configuration.
2. Implement V2 shell and design tokens in parallel with production.
3. Migrate authentication and read-only data views first.
4. Migrate question management and study flows; compare records against current behavior.
5. Migrate AI chat, providers, history, and self-development.
6. Run feature-parity, database-safety, build/lint, and iPhone/PWA verification.
7. Only after explicit parity confirmation, switch the production entry point. Keep rollback to the prior main commit available.



## Preliminary source audit (2026-11-25)

This is a verified partial inventory, not a claim that every repository file or database policy has been audited.

### Viewport and layout findings

- `src/main.jsx` imports `src/index.css` before `src/App.css`. The first stylesheet sets `#root` to `display:flex`, `flex-direction:column`, `text-align:center`, a 1126px width cap, and inline borders. `App.css` later resets only some of those properties (width and min-height), so the remaining root-level rules still participate in the app layout.
- `src/App.css` is 7,386 lines / 222,171 characters. A source scan found 14 `position:fixed` declarations, 76 `transform:` declarations, 1,721 `!important` occurrences, 42 safe-area references, and repeated `100vh`/`100dvh` layout rules. This is a strong CSS-cascade/ownership risk; it does not by itself prove one single cause of the reported offset.
- `src/v2/features/chat/ChatAI.css` is 2,221 lines / 72,261 characters. It contains global `#root:has(.chat-page)` rules as well as a fixed-position chat shell, several repeated chat-shell overrides, and many `!important` declarations. Chat-specific CSS therefore reaches outside the chat component and can change the root layout.
- `src/StudyMode.css`, `src/QuestionList.css`, `src/QuestionRegister.css`, `src/BulkQuestionRegister.css`, and `src/Auth.css` each also declare viewport-height minimums. The current shell and individual screens both claim responsibility for viewport height.
- `BottomNav` is rendered through a portal into `document.body`, while screen content remains under `.app`. The bottom navigation and screen layout are therefore owned by different layout roots.
- `src/main.jsx` installs document-wide gesture/zoom handlers. These are separate from the viewport layout and must be retained or intentionally replaced only after interaction tests.

### Verified application/data surface

- Main screens/components: Auth, home/dashboard, question registration, bulk registration, question list, StudyMode, weak questions, templates, AI question generation, ChatAI, Python Lab, Capability Development Center, Gemini usage/admin, and self-improvement/code-analysis tools.
- Directly referenced Supabase tables found so far: `questions`, `question_progress`, `study_records`, `study_settings`, `chat_messages`, `chat_memories`, `ai_reports`, `ai_improvement_observations`, `ai_improvement_proposals`, `ai_improvement_code_drafts`, `personal_knowledge`, `shared_knowledge`, `studyai_mentor_lessons`, and `studyai_skill_proposals`.
- Directly referenced RPCs found so far: `get_gemini_usage_summary`, `get_cloudflare_neuron_usage_summary`, `get_gemini_usage_history`, `list_active_studyai_skills`, `create_studyai_skill_proposal`, `test_studyai_skill_proposal`, and `adopt_studyai_skill_proposal`.
- Edge Functions found so far: `studyai-gemini-assistant`, `report-unknown-phrase`, `studyai-gemini-mentor`, and `studyai-skill-builder`.
- These are source-code references only. Supabase columns, indexes, RLS policies, triggers, storage buckets, deployed function implementations, and secrets/environment values still require a separate read-only audit before data-layer migration.

### Current baseline files inspected

- `src/main.jsx`, `src/index.css`, `src/App.jsx`, `src/App.css`
- `src/ChatAI.jsx`, `src/ChatAI.css`, `src/StudyMode.jsx`, `src/StudyMode.css`
- `src/Auth.jsx`, `src/QuestionRegister.jsx`, `src/QuestionList.jsx`, `src/BulkQuestionRegister.jsx`, `src/WeakQuestions.jsx`, `src/TemplateQuestions.jsx`
- `src/AIQuestionGenerator.jsx`, `src/PythonLab.jsx`, `src/InstallPage.jsx`
- `src/components/CapabilityDevelopmentCenter.jsx`, `src/components/GeminiUsagePage.jsx`
- Core AI modules: aiEngine, explanationGrader, selfImprovement, codeGeneration, codeUnderstanding, developmentReasoning, knowledgeBase, learningService, geminiMentor, mentorExperiment, autonomousIntelligence, autonomousLearning, studyIntelligence, reasoningEngine, skillRuntime, successSound.


### Database and server-side contract audit (read-only, 2026-11-25)

- The connected Supabase project is active. No schema or data writes were performed during this audit.
- The database contains 20 application tables in `public` and one application table in `private`. All 20 public application tables and the private provider-rotation table report RLS enabled.
- Application tables: `questions`, `question_progress`, `study_records`, `study_settings`, `chat_messages`, `chat_memories`, `ai_reports`, `ai_improvement_observations`, `ai_improvement_proposals`, `ai_improvement_code_drafts`, `personal_knowledge`, `shared_knowledge`, `studyai_phrase_knowledge`, `studyai_mentor_lessons`, `studyai_skill_proposals`, `studyai_skill_registry`, `gemini_api_usage_limits`, `gemini_api_usage_events`, `cloudflare_ai_neuron_usage`, and `cloudflare_ai_neuron_budget_reservations`.
- Private application table: `private.studyai_explanation_provider_rotation`.
- Important data contracts include `questions.question_data` (JSONB), `study_records.question_snapshot` (JSONB snapshot of the question at answer time), `chat_messages.metadata` (JSONB), and the user's chat memory keyed by `user_id`. These must remain compatible; no conversion or reset is allowed as part of the UI rebuild.
- All public application tables have RLS enabled. The current policy catalog also contains duplicate same-purpose policies on `personal_knowledge` and `question_progress`. They are recorded as existing database state and will not be cleaned up during this frontend migration.
- Key server RPC contracts include `reserve_gemini_api_request`, `complete_gemini_api_request`, `next_studyai_explanation_provider`, `reserve_studyai_evolution_neurons`, `settle_studyai_evolution_neurons`, `get_gemini_usage_summary`, `get_gemini_usage_history`, `get_cloudflare_neuron_usage_summary`, `list_active_studyai_skills`, `create_studyai_skill_proposal`, `test_studyai_skill_proposal`, and `adopt_studyai_skill_proposal`.
- The deployed Edge Functions are `studyai-gemini-assistant`, `report-unknown-phrase`, `analyze-unknown-phrase`, `studyai-gemini-mentor`, and `studyai-skill-builder`; all currently require JWT verification.
- The main assistant Edge Function contains provider-specific Gemini, Groq, and Cloudflare Workers AI request paths, quota reservations/completions, and Cloudflare neuron accounting. The mentor/skill-building functions also have distinct Cloudflare-only paths for self-development. V2 must preserve these distinctions rather than replacing them with a simplified generic provider switch.
- No Storage buckets are currently configured. The current application must not gain an implicit dependency on a new bucket during migration.
- Fifteen applied Supabase migrations were listed. No migration was created or applied for V2.

### Confirmed layout conflict and cleanup (2026-11-25)

- The original source audit found html/body/#root:has(.chat-page) selectors and a fixed-position .chat-page block in src/ChatAI.css. These global root selectors have now been removed. ChatAI.css styles the chat component only; it no longer changes document-root positioning, dimensions, or overflow.
- AppShell now owns the studyai-ai-screen class on html and body, and owns the AI shell's VisualViewport height/offset. The chat page itself is positioned inside the shell rather than independently fixing the document.
- The V2 shell now provides one shared minimum-height calculation for StudyMode, QuestionList, QuestionRegister, and BulkQuestionRegister. Their individual CSS files no longer claim a separate 100vh page height.
- Legacy App.css and ChatAI.css still contain historical component/theme rules and require a complete scoped-style migration. The structural cleanup reduces competing viewport owners but is not proof of iPhone runtime correctness.

### Work still outstanding

- [x] Move all primary route screens under the V2 feature tree and route them through AppRoutes.
- [ ] Finish ChatAI / StudyMode decomposition and fully scope legacy CSS. StudyMode's grading, question-key, shuffle, priority, result-summary, and chart logic are already separated into helper modules/components. ChatAI's composer, message list, panels, shortcuts, question card, and utilities are separated, but its main component remains large. The two screen stylesheets have had the identified generic selectors scoped; the broad legacy `App.css` still needs a full selector/ownership pass.
- [x] Move application-side PostgREST table/RPC access behind the Study, Chat, Admin, Knowledge, Mentor, and Usage repositories; generate `src/types/database.types.ts` from the live Supabase schema and bind the shared Supabase client/repository factories to `Database`. Edge Function-internal service-role access remains server-side by design.
- [x] Add a thin client AI Gateway and route all existing front-end Edge Function calls through it without changing payloads.
- [x] Compare deployed `studyai-gemini-assistant` version 64 with GitHub and sync the deployed source into the rebuild branch only; add static contract tests for provider routing, quota accounting, study-question routing, explanation grading, and generation/diagnostic modes. No Edge Function deployment was performed.
- [ ] Complete study-session resume/interrupt, grading/fallback, host/admin, and provider-usage regression tests. Chat history and memory repository contract tests have now been added; end-to-end behavior remains unverified.
- [x] Run repository contract tests, V2 ESLint, Vite production build, and verify GitHub Actions: 74/74 tests passed, ESLint passed, and Vite production build/PWA generation passed on commit `2f78035dfb4f6f862c7796cdc8cf2c87cdeee937`.
- [ ] Verify iPhone standalone PWA safe areas, keyboard open/close, scrolling, and every screen on a real device.
- [ ] Switch production only after parity and verification; retain rollback.


## Verification status (updated 2026-11-25)

- [x] Isolated rebuild branch created from current main; production `main` remains unchanged.
- [x] Repository source tree, major screens, AI modules, PWA config, CSS ownership, Supabase tables/RPC/RLS, migrations, and deployed Edge Function versions inventoried (secrets and all runtime environment values are intentionally not exposed).
- [x] V2 AppShell, VisualViewport measurement, safe-area variables, and independent BottomNavigation implemented.
- [x] Main application screens moved into V2 feature folders and AppRoutes/App entry imports switched to the V2 modules.
- [ ] Complete feature parity and real interaction regression checks (including AI provider/fallback behavior and deployed assistant Edge Function version 64 contract).
- [x] GitHub Actions verification on commit `23c82f1630417f33ddd3b760d248ee050da4fdc5`: 75/75 Node tests passed, ESLint passed, Vite production build passed, and PWA generation completed.
- [ ] iPhone standalone PWA verification: all screens, safe areas, keyboard open/close, scrolling, and navigation on a physical device.
- [ ] Production switch; keep `main` and current deployed app untouched until the above checks pass.


### Additional isolation and regression work (2026-11-25)

- Scoped ChatAI's math typography selectors beneath `.chat-page`; these class names are not used by StudyMode, so the chat stylesheet no longer styles a similarly named element on another screen.
- Scoped StudyMode's `.show-answer-button` and difficulty-label selectors beneath `.study-page`, preventing the StudyMode stylesheet from changing unrelated screens.
- Added layout-contract assertions for both CSS boundaries.
- Expanded study regression coverage for single/multiple-choice option shuffling, ordering questions, immutable source question data, stable question keys, weakness prioritization, mastered-question exclusion, and order-independent multi-answer checking.
- These latest commits have been pushed to the isolated V2 branch. The branch's configured GitHub Actions workflow runs tests, V2 lint, and the production build on pushes; the latest run on commit `23c82f1630417f33ddd3b760d248ee050da4fdc5` completed successfully: 75 tests passed, ESLint passed, and Vite production build/PWA generation passed.
- No production deployment, Supabase schema change, or live user-data write was performed.

- Added repository contract tests for chat history loading (user scoping, newest-first ordering, bounded result size) and chat-memory read/update/insert ownership; latest CI confirms they pass.
- Extracted 323 lines of pure chat/session intent and memory-normalization helpers from ChatAI into `chatUtils.js`, and 227 lines of study-session answer, option-shuffling, difficulty, progress, and prioritization helpers from StudyMode into `studyUtils.js`. Added focused tests for both modules.
- Removed the legacy AI-page `html/body/#root:has(...)` background detection from `App.css`; AppShell now applies the AI background to `html`, `body`, and `#root` using its `studyai-ai-screen` state class.
- Expanded `lint:v2` to lint the complete `src/v2`, `src/ai`, and `tests` trees rather than a selected file list. Resolved the surfaced lint errors, including narrow documented exceptions for synchronous account-data resets and extracted AI-generated question ID creation into `questionFactory.js`.
- Latest GitHub Actions run on `2f78035dfb4f6f862c7796cdc8cf2c87cdeee937` confirms 74/74 tests passed, full V2+AI lint passed, and the Vite production build/PWA generation passed. The remaining full legacy CSS scoping and further ChatAI/StudyMode component decomposition are still open.


### Latest branch state (after 2026-11-25 follow-up commits)

- The latest confirmed GitHub Actions success is commit `23c82f1630417f33ddd3b760d248ee050da4fdc5` (70 tests, V2 ESLint, Vite build, and PWA output). The current classifier quota-protection changes are included in this successful run.
- The rebuild branch remains 243 commits ahead of `main` and zero commits behind it at the time of this check. `main` has not been changed.

### Edge Function source verification (2026-11-25)

- The deployed studyai-gemini-assistant v64 is ACTIVE with JWT verification enabled. Its 89,747-character index.ts matches the rebuild branch source byte-for-byte.
- studyai-gemini-mentor v18, studyai-skill-builder v6, and analyze-unknown-phrase v7 also match the branch source byte-for-byte. report-unknown-phrase v8 differs only by one leading newline.
- The deployed assistant's classify_study_explanation_route is now called by ChatAI with both the active StudyMode question and the last successfully answered question. Explicit current/last targets are not swapped; a quota/usage-manager block does not trigger a local route fallback.
- These checks were read-only. No Edge Function deployment or Supabase data/schema write occurred.


### Latest verified state — 2026-11-25

- Current isolated branch head: `76d20b8bdaecd0a82e7f945bc143e6939a59f432`.
- Compared with `main`: 303 commits ahead, 0 behind; 85 files changed. Production `main` remains untouched.
- GitHub Actions run `45559324099` completed successfully: 81/81 Node tests passed, full `eslint src/v2 src/ai tests` passed, and `npm run build` completed with Vite production output and PWA generation.
- Primary feature screens are lazy-loaded with React `Suspense`; the accessible route fallback reserves the screen area, including a full-height fallback on the AI page. Route contract tests cover the lazy imports, fallback sizing, and MyPage goal-editor remount.
- Weak-only StudyMode now reports interrupted-session state through `onIncompleteChange`, so the navigation indicator is preserved when a weak-question session is left unfinished.
- The usage dashboard refresh now reads the latest summary without a stale effect closure.
- The ChatAI and StudyMode helper extractions, question persistence factory, AI provider/fallback contract tests, and single-owner viewport geometry checks are included in the successful branch build.
- Still not complete: full legacy CSS migration/scoping, further decomposition of ChatAI/StudyMode orchestration, end-to-end real AI request testing, physical iPhone/PWA keyboard and safe-area verification, and production cutover. Do not merge or deploy until these are completed and the user confirms device verification.
- No production deployment, Supabase schema mutation, or live user-data write was performed during this verification.

### Latest follow-up verification (2026-11-25, supersedes earlier test-count snapshots)

- [x] Latest GitHub Actions run `45559503245` on commit `76cb3ae1bcfb301a7d3fe182772fb0678406a3ce`: **83/83 tests passed**, full `eslint src/v2 src/ai tests` passed, and Vite production build plus PWA generation passed.
- [x] Lazy-loaded route chunks behind an in-shell `Suspense` fallback. The initial JS entry chunk is now 481.01 kB (138.82 kB gzip); ChatAI is split into its own 120.62 kB (39.76 kB gzip) chunk. Host self-improvement remains a separate on-demand chunk.
- [x] Added explicit CSS specificity protection and regression tests so legacy `.app:not(.ai-page)` bottom padding and legacy fixed-height AI rules cannot take ownership away from V2 AppShell.
- [x] Weak-only study routes now send incomplete-session state to BottomNavigation.
- [x] Added regression tests for question update payloads: client-only `cloudId` is removed before persistence while the source object remains unchanged.
- [x] Verified the generated Supabase TypeScript schema against the live project's type generator. `src/types/database.types.ts` matches the generated output exactly after its two explanatory header comments; `src/supabase.js` attaches the `Database` generic to the client.
- [ ] Still outstanding: full legacy CSS migration/scoping and decomposition of the large ChatAI/StudyMode orchestration components.
- [ ] Still outstanding: end-to-end live AI provider/fallback requests, full user-flow regression against existing accounts/data, and physical iPhone PWA verification (all screens, 320px width, safe areas, keyboard open/close, scrolling, navigation).
- [ ] Production cutover remains blocked until those checks are complete and the user explicitly confirms device verification. `main`, production deployment, Supabase schema, and user rows remain unchanged.
### Viewport ownership follow-up (2026-11-25)

- [x] Removed `100dvh` min-height ownership from the V2 base stylesheet's `html`, `body`, and `#root`; the V2 AppShell is now the only global viewport-height owner.
- [x] Removed the standalone `100vh` min-height from the authentication screen; authentication/loading routes use the AppShell's no-navigation viewport container.
- [x] Added regression coverage proving base CSS and Auth.css do not compete with AppShell viewport height.
- [x] GitHub Actions run `45559663690` on commit `dcf688c0` passed **84/84 tests**, full V2+AI ESLint, Vite production build, and PWA generation.
- [ ] Physical iPhone testing is still required; removing competing CSS viewport owners is source-level verification, not proof of real-device keyboard/safe-area behavior.
### Preview deployment and safe device testing (2026-11-25)

- Cloudflare Pages preview alias: `https://rebuild-studyai-v2-feature-p.pages.dev` (deployment `fadf9515-339f-4a75-8db3-84502d6aaddd`, source commit `b3014787b865af0f4630d6b9aec82c064aa7df0d`, deploy stage success).
- The Pages preview environment currently uses the same Supabase project URL and publishable key as production. Do not use the preview for write-capable account testing until a separate Supabase development branch/project is connected.
- Supabase quoted a development branch cost of USD 0.01344/hour. No branch was created and no additional Supabase cost was incurred. Wait for explicit user approval before creating one.
- The preview may be used to inspect the unauthenticated/auth screen layout only; full signed-in feature and CRUD testing is blocked until the preview has isolated backend data.