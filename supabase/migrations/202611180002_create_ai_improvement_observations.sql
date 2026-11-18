-- StudyAI Step 4 / Stage 1: detected improvement opportunities
-- Stores diagnostic signals only; raw user messages and assistant responses are not stored.

create table if not exists public.ai_improvement_observations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  signal_type text not null check (
    signal_type in (
      'unknown_request_fallback',
      'low_topic_coverage',
      'empty_answer'
    )
  ),
  priority text not null default 'medium' check (
    priority in ('low', 'medium', 'high')
  ),
  title text not null,
  summary text not null,
  metrics jsonb not null default '{}'::jsonb,
  status text not null default 'detected' check (
    status in ('detected', 'reviewed', 'resolved', 'ignored')
  ),
  created_at timestamptz not null default now()
);

create index if not exists ai_improvement_observations_user_created_idx
  on public.ai_improvement_observations (user_id, created_at desc);

create index if not exists ai_improvement_observations_signal_idx
  on public.ai_improvement_observations (signal_type, created_at desc);

alter table public.ai_improvement_observations enable row level security;

drop policy if exists "Users can read their own improvement observations"
  on public.ai_improvement_observations;
create policy "Users can read their own improvement observations"
  on public.ai_improvement_observations
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own improvement observations"
  on public.ai_improvement_observations;
create policy "Users can create their own improvement observations"
  on public.ai_improvement_observations
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own improvement observations"
  on public.ai_improvement_observations;
create policy "Users can update their own improvement observations"
  on public.ai_improvement_observations
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.ai_improvement_observations to authenticated;
revoke all on public.ai_improvement_observations from anon;
