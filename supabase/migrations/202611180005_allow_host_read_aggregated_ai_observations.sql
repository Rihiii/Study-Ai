-- Allow the designated StudyAI host account to review aggregated diagnostic signals.
-- These rows contain only signal types, summaries and metrics; raw chat text is not stored here.
-- Proposals and generated code drafts remain owned by the host account.

drop policy if exists "StudyAI host can read aggregated improvement observations"
  on public.ai_improvement_observations;

create policy "StudyAI host can read aggregated improvement observations"
  on public.ai_improvement_observations
  for select
  to authenticated
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) = '23j116@kaetsuariake.ed.jp'
  );

comment on policy "StudyAI host can read aggregated improvement observations"
  on public.ai_improvement_observations is
  'Allows the designated StudyAI host to analyze non-content diagnostic signals across users. Does not expose chat_messages or raw conversation text.';
