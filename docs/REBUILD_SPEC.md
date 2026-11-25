# StudyAI rebuild — independent implementation

## Non-negotiable rule
This branch starts from a clean application tree. No V1/V2 source files, CSS, JSX, components, hooks, layout utilities, or copied implementation logic are carried forward. Existing StudyAI is a product and visual reference only. New frontend behavior is authored independently.

The existing repository and its `main` branch remain the canonical production source until the rebuild is verified and explicitly promoted.

## Visual direction
- Preserve the original StudyAI light-green visual language for regular screens.
- Preserve the dark, high-contrast AI chat scene.
- Recreate the floating iOS-like glass navigation with restrained active-state emphasis and press feedback.
- Keep the host theme purple, using a server-controlled Supabase `app_metadata.role === "host"` or `app_metadata.is_host === true` claim; do not grant host UI privileges from editable user metadata.
- Keep the app content constrained to 480px.
- Use custom vector iconography, not emoji-based navigation.
- Recreate animations as new CSS behavior; do not transplant old animation code.

## Layout invariants
- One application frame owns the visible viewport.
- The app shell reads the actual `window.visualViewport.height` and updates one CSS viewport-height variable. No keyboard correction constants or accumulated translate offsets.
- Header, scrollable content, chat composer, and navigation are separate flex regions.
- Scrollable children use `min-height: 0`.
- The bottom navigation stays in normal flex layout rather than being positioned with screen-height correction values.
- Safe-area insets are applied once at the relevant shell edge.
- In chat, only the message list scrolls; the composer and navigation do not become part of the scroll region.
- Screen-specific theme and component styles must not leak into other scenes.

## Backend and data safety
- Existing Supabase data remains in place; the rebuild does not migrate or rewrite user question data.
- The existing `questions`, `study_records`, `study_settings`, `question_progress`, `chat_messages`, and related tables were inspected read-only.
- Existing row-level security is enabled. New client queries always include the authenticated user id as an additional ownership filter.
- The current secured assistant Edge Function is invoked as a backend API; no provider API keys or service-role credentials are exposed in the browser.
- No schema changes have been made.
- The existing assistant function already handles provider fallback. The new frontend only calls its authenticated endpoint.

## Current implementation
1. Fresh React/Vite/PWA shell, light-green home scene, glass navigation, independent dark chat scene, and visual viewport measurement.
2. Supabase sign-in/sign-up and session restoration.
3. Home dashboard reads question count, today's study count, accuracy, and daily goal.
4. Question library supports latest-page retrieval, search/filter, pagination, manual creation for written/explanation/single/multiple/ordering formats, and deletion.
5. Study mode supports 5/10/20/30/50/100/300 questions, weighted weak-question sampling, weak-only sessions, basic answer checking, unknown-answer marking, progress updates, and result summary.
6. AI chat calls the authenticated assistant Edge Function, stores messages, restores recent chat sessions, exposes `@` shortcuts, and displays thinking/provider status.
7. My Page supports daily-goal editing, user light/dark theme choice, and role-claim-based host purple styling.

## Remaining phases
- Complete question editing, image attachments, bulk registration, and template-question workflows.
- Match every original screen and micro-interaction against current visual references.
- Add AI explanation grading with equivalent-answer handling and provider fallback.
- Complete weak-question review, study analytics, and session interruption recovery.
- Rebuild host reports and API-usage views with server-enforced authorization.
- Add regression tests for question grading, ownership, and persistence.
- Validate on physical iPhone sizes, especially keyboard open/close in standalone PWA.
- Only after all checks pass, review a controlled promotion to `main` and a separate production deployment decision.

## Validation
The GitHub Actions workflow runs Node layout-contract tests and a Vite PWA build on every push to the rebuild branch. Automated structural tests are necessary but do not replace physical-device testing.
