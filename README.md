# StudyAI — fresh application rebuild

StudyAI is being rebuilt as a new application inside the existing `Rihiii/Study-Ai` repository. The `studyai-rebuild-from-zero` branch is the isolated implementation workspace. The existing `main` branch is left untouched.

## Source-code rule
No V1/V2 application source, CSS, JSX, components, or layout logic is reused. The new app is authored independently. Existing StudyAI is used only as a product/design reference. Existing Supabase tables and secured Edge Function endpoints are treated as backend services so user data and AI capabilities can remain available without copying their frontend implementation.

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
- Read-only dashboard statistics and daily-goal display
- Question library search/filter, pagination, manual registration, and deletion
- Study session selection up to 300 questions, weighted weak-question priority, single/multiple-choice and ordering interactions, answer recording, and session results
- Fresh authenticated AI chat and AI explanation-grading Edge Function source, with Gemini → Groq → Cloudflare AI fallback; persisted messages, recent history, and `@` shortcuts
- JSON bulk import (up to 300 questions), optional question images, and chapter/difficulty filters

## Not yet complete
Full question editing, templates, advanced study analytics, AI reports/admin tools, detailed host permissions, Edge Function deployment, and final iPhone/PWA visual verification remain in progress.

See [docs/REBUILD_SPEC.md](docs/REBUILD_SPEC.md) for architecture constraints and the validation plan.
