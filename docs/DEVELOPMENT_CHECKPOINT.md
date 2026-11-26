# StudyAI rebuild checkpoint

## Non-negotiable rebuild rules

- Work in the existing `Rihiii/Study-Ai` repository.
- This branch is a fresh implementation, not a V1/V2 patch.
- Do not copy old JSX, CSS, components, hooks, or layout logic. Existing visuals and behavior may be consulted only as product/design references.
- Keep the existing Supabase Auth and user data so accounts, questions, study history, and learning memories are retained.
- Keep changes isolated and committed in small feature-sized steps.
- GitHub Actions has passed the Node layout-contract tests and Vite PWA build for the latest viewport-layout changes. Physical iPhone/PWA behavior is still unverified.

## Current development branch

`studyai-v3-v1-reference-rebuild`

## Freshly implemented application areas

- New app shell, responsive screen structure, Safe Area handling, and one shared `visualViewport.height` measurement. The app shell remains anchored at the screen origin (no `offsetTop` or viewport-scroll repositioning); in chat, the bottom navigation is hidden while the keyboard is open so the composer stays at the visible bottom. The composer remains in normal flex flow with no translate offsets.
- Original soft green/white main-app theme, separate dark AI chat, optional user dark theme, and purple host theme.
- Original StudyAI robot emblem and PWA SVG icon.
- New Supabase authentication screen with password recovery.
- Home dashboard with daily statistics, editable daily goal support, and recent study history.
- Question library with registration, editing, deletion, image URLs, category/chapter/difficulty filters, paginated loading, and JSON bulk import (up to 300 questions).
- Study sessions with 5/10/20/30/50/100/300 question counts, subject/chapter/difficulty filters, weak-question prioritization, single/multiple/ordering answers, blank-answer grading, unknown-answer review, explanations, AI grading for explanation questions, and a result summary.
- Dedicated weak-question library with subject, chapter, and difficulty filters; review launches carry the selected filters into the session.
- Study-pool progress metadata is paginated in 1,000-row pages as well as question rows, so large accounts do not silently lose weakness data at the PostgREST row cap.
- Question pagination now uses a stable secondary ID sort when creation timestamps match, reducing skipped or repeated rows across page boundaries.
- Home daily-answer counts use the Japan Standard Time day boundary rather than the device's local timezone.
- The single-question editor's fixed-answer field is no longer browser-required when an explanation question already has grading keywords or an explanation; this aligns native form validation with the app's explanation-question rules.
- Per-user interrupted-session recovery with saved answer state and a subtle Study navigation indicator.
- AI chat with persisted sessions, recent history drawer, contextual `@` shortcuts, thinking/aurora state, and per-user learning memory.
- Explicit unknown-term report shortcut that writes to the host report inbox without sending a separate “report sent” message.
- Host dashboard for provider usage, token counts, Cloudflare Neurons estimates, editable server-enforced provider/app RPM/TPM/RPD limits, per-request user identity, 60-second automatic refresh, unknown-term reports, observations, and proposals.
- Dedicated frontend AI repository layer with response validation; the UI no longer calls retired V1/V2 assistant endpoints.
- New independent Supabase Edge Function source for AI chat, AI explanation grading, and host dashboard. Gemini → Groq → Cloudflare fallback, server-side usage logging, estimated token accounting when provider metadata is absent, configured request limits, and Japan-midnight daily reset.
- New provider setup/deployment documentation.

## Deliberately outside the current completion scope

- Python Lab is excluded from V3 by explicit user direction.

## Partially implemented; not yet feature-parity complete

- Template library: a new independent screen, search, category filters, answer/explanation preview, multi-select, bulk add, and duplicate detection are implemented. It currently contains 25 newly authored starter questions. The complete 785-question V1 catalogue has not yet been recreated.
- AI self-development: host-only AI-assisted improvement proposal drafting is implemented in source. AI grading quality anomaly detection is now implemented in source: it flags score/correctness contradictions, empty feedback, exact normalized reference-answer matches marked incorrect, and cases where all required keywords appear but the answer is marked incorrect. It records only provider, score, correctness, reason codes, and counts (not the question or student answer) as a host-reviewable observation. Detection never silently changes the student's grade. It sends aggregated observation summaries (not raw chat messages) to the AI, validates the returned structure, fixes target files server-side, and stores proposals as drafts. The chat Edge Function records generic fallback and total-provider-failure observations, with a 15-minute per-user/per-signal throttle. The host can approve, reject, or return a proposal to draft; these actions update only the proposal status. The host can also mark observations reviewed, resolved, ignored, or return them to detected; reviewer ID and review timestamp are recorded. V3 now includes a new migration for observation/proposal tables with RLS. Low-topic-coverage observation detection, live migration application, and Edge Function deployment remain pending. No code is edited or deployed automatically.

## Still separate from development

- Automated layout-contract tests and Vite PWA build: passed in GitHub Actions for the latest viewport-layout commit.
- Edge Function deployment to Supabase.
- PWA deployment.
- iPhone/PWA visual and interaction verification, especially keyboard open/close, all screens, Safe Area, and bottom navigation.
- Final merge to `main`.

## Important backend constraints

- AI Edge Functions require JWT verification.
- Provider secrets stay in Supabase Edge Function secrets; never expose them as `VITE_*` variables.
- Host administration is authorized by `app_metadata.role === "host"` or `app_metadata.is_host === true`.
- The service-role key is used only inside Edge Functions.
- Usage limits are read from `gemini_api_usage_limits`; daily limits reset at 00:00 Asia/Tokyo.
- Existing Supabase data is preserved. A new V3 migration file now defines the AI improvement workflow tables and access policies, but it has not been applied to the live Supabase project. No live Edge Function deployment has been performed.
