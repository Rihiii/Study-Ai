-- StudyAI V3: privacy-limited AI improvement observations and human-reviewed proposals.
-- This migration creates data structures only. It does not grant the AI permission to change source code.

create table if not exists public.ai_improvement_observations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  signal_type text not null check (signal_type in (
    'unknown_request_fallback',
    'low_topic_coverage',
    'empty_answer',
    'grading_quality_anomaly'
  )),
  priority text not null check (priority in ('low', 'medium', 'high')),
  title text not null check (char_length(title) between 1 and 140),
  summary text not null check (char_length(summary) between 1 and 700),
  metrics jsonb not null default '{}'::jsonb,
  status text not null default 'detected' check (status in ('detected', 'reviewed', 'resolved', 'ignored')),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists ai_improvement_observations_user_signal_created_idx
  on public.ai_improvement_observations (user_id, signal_type, created_at desc);

create table if not exists public.ai_improvement_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  signal_type text not null check (signal_type in (
    'unknown_request_fallback',
    'low_topic_coverage',
    'empty_answer',
    'grading_quality_anomaly'
  )),
  title text not null check (char_length(title) between 1 and 140),
  priority text not null check (priority in ('low', 'medium', 'high')),
  impact_score integer not null default 0 check (impact_score between 0 and 100),
  confidence text not null check (confidence in ('low', 'medium', 'high')),
  risk_level text not null check (risk_level in ('low', 'medium', 'high')),
  risk_reason text not null check (char_length(risk_reason) between 1 and 500),
  target_files jsonb not null default '[]'::jsonb,
  summary text not null check (char_length(summary) between 1 and 700),
  implementation_plan jsonb not null default '[]'::jsonb,
  test_plan jsonb not null default '[]'::jsonb,
  code_generation_prompt text not null check (char_length(code_generation_prompt) between 1 and 6000),
  status text not null default 'draft' check (status in ('draft', 'approved', 'rejected', 'applied')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_improvement_proposals_created_idx
  on public.ai_improvement_proposals (created_at desc);

create index if not exists ai_improvement_proposals_status_created_idx
  on public.ai_improvement_proposals (status, created_at desc);

alter table public.ai_improvement_observations enable row level security;
alter table public.ai_improvement_proposals enable row level security;

drop policy if exists "Users can read their own improvement observations" on public.ai_improvement_observations;
create policy "Users can read their own improvement observations"
  on public.ai_improvement_observations
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can read their own improvement proposals" on public.ai_improvement_proposals;
create policy "Users can read their own improvement proposals"
  on public.ai_improvement_proposals
  for select to authenticated
  using (auth.uid() = user_id);

grant select on public.ai_improvement_observations to authenticated;
grant select on public.ai_improvement_proposals to authenticated;
revoke all on public.ai_improvement_observations from anon;
revoke all on public.ai_improvement_proposals from anon;
