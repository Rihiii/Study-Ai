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

## Verification status

- [x] Isolated rebuild branch created from current main.
- [x] Current app core files fetched for baseline review.
- [ ] Full source, CSS, database/RPC, environment, and PWA inventory.
- [ ] V2 shell implementation.
- [ ] Feature migration and parity checks.
- [ ] Build/lint and real-device verification.
