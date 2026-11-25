# StudyAI rebuild — independent implementation

## Non-negotiable rule
This implementation is authored from a blank application tree. No V1/V2 source files, CSS, JSX, components, layout utilities, or copied implementation logic are carried forward. Existing StudyAI is a visual and product-behavior reference only.

## Visual direction to preserve
- Deep green foundation, restrained bright-green accents, balanced information density.
- Dark surfaces with subtle borders, soft gradients, rounded geometry, and restrained motion.
- iOS-like navigation interactions and smooth but subtle press feedback.
- App content constrained to a maximum width of 480px.
- Custom vector iconography rather than emoji-based interface icons.
- Chat assistant identity, thinking indicator, message bubbles, and compact composer.
- Host-specific purple theme and user-selectable theme are planned as separate design tokens; not implemented in this first foundation.

## Layout invariants
- One vertical application frame owns the viewport.
- Header, scrollable content, composer, and bottom navigation are separate flex regions.
- Scrollable children must use min-height: 0.
- Bottom navigation is in normal flex layout, not positioned using screen-height correction constants.
- Safe-area insets are applied at the shell edges.
- Chat composer is a non-shrinking flex region; only the message list scrolls.
- Use dynamic viewport sizing with a 100vh fallback; do not accumulate keyboard offsets.
- Do not let page-specific styles leak into unrelated screens.

## Planned implementation phases
1. New shell, visual tokens, responsive navigation, and chat layout.
2. Authentication and Supabase adapter, with schema compatibility reviewed before writes.
3. Question registration, bulk registration, list/filtering, and templates.
4. Study session engine, grading, explanations, weak-question prioritization, and study records.
5. AI chat, provider routing/fallback, chat history, and memory.
6. Host tools, usage reporting, AI improvement workflows, and theme controls.
7. iPhone/PWA validation, accessibility, automated tests, and production deployment review.

## Data safety
No database schema mutation or production data migration is performed by the UI foundation. Existing Supabase credentials must be supplied through environment variables and must never be committed.
