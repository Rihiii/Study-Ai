# StudyAI — fresh application rebuild

StudyAI is being rebuilt as a new application inside the existing `Rihiii/Study-Ai` repository. The `studyai-rebuild-from-zero` branch is the isolated implementation workspace. The existing `main` branch is left untouched.

## Source-code rule
No V1/V2 application source, CSS, JSX, components, or layout logic is reused. The new app is authored independently. Existing StudyAI is used only as a product/design reference. Existing Supabase Auth and database tables are used as data services so existing user accounts and study data can be retained. All new AI Edge Function source is authored separately.

## Development
- Node.js 22
- `npm install`
- `npm run dev`
- `npm test`
- `npm run build`

## Environment
Copy `.env.example` to `.env.local` and provide:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Use only the Supabase publishable/anon key in the browser. Never add a service-role key or provider API key to frontend environment variables.

## Implemented in the current foundation
- Fresh React/Vite application shell and standalone PWA configuration
- Independent light-green home design, glass navigation, dark AI chat scene, user dark theme, and role-claim-based host purple theme
- Live visual-viewport measurement and structural layout regression tests
- Supabase authentication
- Dashboard statistics, editable per-user daily learning goals, and a host-authorized server panel for Gemini/Groq/Cloudflare usage, API limits, AI reports, and improvement proposals
- Question library search/filter, pagination, manual registration, editing, deletion, and bulk import
- Study session selection up to 300 questions, weighted weak-question priority, single/multiple-choice and ordering interactions, answer recording, and session results
- Fresh authenticated AI chat and AI explanation-grading Edge Function source, with Gemini → Groq → Cloudflare AI fallback and server-side provider usage logging; persisted messages, recent history, `@` shortcuts, and explicit per-user learning-preference memory (the new functions are source-only until the separate deployment step)
- JSON bulk import (up to 300 questions), optional question images, and chapter/difficulty filters

## Not yet complete
Templates, advanced study analytics, AI reports/admin tools, detailed host permissions, Edge Function deployment, and final iPhone/PWA visual verification remain in progress.

See [docs/REBUILD_SPEC.md](docs/REBUILD_SPEC.md) for architecture constraints and the validation plan.


Development continuation notes: [docs/DEVELOPMENT_CHECKPOINT.md](docs/DEVELOPMENT_CHECKPOINT.md).
