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
- The app shell reads `window.visualViewport.height` and updates one shared CSS height value for every scene. Its top edge remains fixed at zero; viewport scroll and `offsetTop` never reposition the app shell. No keyboard correction constants or accumulated translate offsets are used.
- Header, scrollable content, chat composer, and navigation are separate flex regions.
- Scrollable children use `min-height: 0`.
- The bottom navigation stays in normal flex layout rather than being positioned with screen-height correction values.
- Safe-area insets are applied once at the relevant shell edge.
- In chat, only the message list scrolls. The composer stays in normal flex flow; the bottom navigation is hidden while the software keyboard is open and returns when it closes.
- Screen-specific theme and component styles must not leak into other scenes.

## Backend and data safety
- Existing Supabase data remains in place; the rebuild does not migrate or rewrite user question data.
- The existing `questions`, `study_records`, `study_settings`, `question_progress`, `chat_messages`, and related tables were inspected read-only.
- Existing row-level security is enabled. New client queries always include the authenticated user id as an additional ownership filter.
- The new authenticated AI Edge Functions are invoked as backend APIs; provider API keys and the service-role credential remain server-side.
- Provider usage events are recorded server-side. App-wide and per-provider RPM/TPM/RPD limits are enforced before provider calls, with daily resets at 00:00 Japan Standard Time.
- Host dashboard access and quota updates require a verified host claim in app_metadata.
- No schema changes have been made.
- The existing assistant function already handles provider fallback. The new frontend only calls its authenticated endpoint.

## Current implementation

1. Fresh React/Vite/PWA application shell with an independently authored light-green visual system, custom robot mark, responsive 480px frame, glass-style navigation, dark AI chat scene, and viewport/safe-area layout foundation.
2. Supabase sign-in, sign-up, password recovery, and session restoration.
3. Home dashboard with total questions, today's study count, accuracy, daily goal, and recent study activity.
4. Question library with manual creation, editing, deletion, search, subject/chapter/difficulty filters, pagination, image URLs, and validated JSON bulk registration up to 300 questions.
5. Study mode with 5/10/20/30/50/100/300 question sessions, subject/chapter/difficulty filters, weighted weak-question priority, weak-only mode, written/single/multiple/ordering question types, unknown-answer handling, answer history, and result summary.
6. Weak-question library with subject/chapter/difficulty filters; selected filters are carried into a focused review session.
7. Per-user interrupted-session persistence with answer restoration and a subtle Study navigation indicator.
8. AI tutor chat with persisted sessions, recent history panel, contextual @ shortcuts, thinking state, provider label, and per-user learning memory. Explicit unknown-term reports are stored for host review without a separate report notification message.
9. Dedicated AI frontend repository layer with response validation. The frontend calls only the new studyai-chat and studyai-grade-answer endpoints; no retired V1/V2 assistant endpoint is used.
10. AI explanation grading with equivalent-answer guidance and server-side Gemini → Groq → Cloudflare fallback.
11. My Page with editable daily goal, user light/dark theme choice, and host-only purple theme.
12. Host dashboard with per-request account identification, provider token history, Cloudflare Neurons estimates, unknown-term reports, AI observations/proposals, and editable server-enforced provider/app RPM/TPM/RPD limits.
13. New independent Supabase Edge Function source for chat, answer grading, and host dashboard. Usage limits and telemetry are enforced server-side; the service-role key is never sent to the browser.

## Remaining development scope

- Template-question additions.
- AI self-development / automatic code modification.
- Further design and interaction refinement against the original visual references, without copying old implementation code.
- Improve accessibility, empty/error states, and data recovery paths as development continues.

## Separate verification and release phase

- Automated layout-contract tests and Vite PWA build: passed in GitHub Actions for the latest viewport-layout commit.
- Edge Function deployment to Supabase.
- PWA deployment.
- Physical iPhone/PWA visual and interaction checks, especially keyboard open/close, all scenes, Safe Area, and bottom navigation.
- Confirm database ownership and API quota behavior against the live project.
- Only after all checks pass, review a controlled promotion to main and a separate production deployment decision.

## Validation
The GitHub Actions workflow runs Node layout-contract tests and a Vite PWA build on every push to the rebuild branch. Automated structural tests are necessary but do not replace physical-device testing.
