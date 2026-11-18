-- StudyAI Step 4 / Stage 3: reviewed improvement proposals
-- Stores proposal specifications only. It never executes or applies source code.

create table if not exists public.ai_improvement_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  signal_type text not null check (signal_type in ('unknown_request_fallback', 'low_topic_coverage', 'empty_answer')),
  title text not null,
  priority text not null check (priority in ('low', 'medium', 'high')),
  impact_score integer not null default 0 check (impact_score between 0 and 100),
  confidence text not null check (confidence in ('low', 'medium', 'high')),
  risk_level text not null check (risk_level in ('low', 'medium', 'high')),
  risk_reason text not null,
  target_files jsonb not null default '[]'::jsonb,
  summary text not null,
  implementation_plan jsonb not null default '[]'::jsonb,
  test_plan jsonb not null default '[]'::jsonb,
  code_generation_prompt text not null,
  status text not null default 'draft' check (status in ('draft', 'approved', 'rejected', 'applied')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_improvement_proposals_user_created_idx
  on public.ai_improvement_proposals (user_id, created_at desc);
create index if not exists ai_improvement_proposals_signal_status_idx
  on public.ai_improvement_proposals (user_id, signal_type, status);

alter table public.ai_improvement_proposals enable row level security;

drop policy if exists "Users can read their own improvement proposals" on public.ai_improvement_proposals;
create policy "Users can read their own improvement proposals"
  on public.ai_improvement_proposals for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own improvement proposals" on public.ai_improvement_proposals;
create policy "Users can create their own improvement proposals"
  on public.ai_improvement_proposals for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own improvement proposals" on public.ai_improvement_proposals;
create policy "Users can update their own improvement proposals"
  on public.ai_improvement_proposals for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.ai_improvement_proposals to authenticated;
revoke all on public.ai_improvement_proposals from anon;
