-- StudyAI structured skill proposal and registry tables.
-- This file records the schema already applied to the Supabase project.
-- Do not re-run manually against the live project: the original migration
-- has already been applied there.

create table if not exists public.studyai_skill_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  proposal_type text not null default 'rule'
    check (proposal_type in ('rule', 'structured_skill')),
  skill_key text not null,
  title text not null,
  description text not null default '',
  definition jsonb not null default '{}'::jsonb,
  test_cases jsonb not null default '[]'::jsonb,
  source_proposal_id uuid references public.ai_improvement_proposals(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'testing', 'passed', 'failed', 'approved', 'rejected', 'archived')),
  validation_report jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists studyai_skill_proposals_user_status_idx
  on public.studyai_skill_proposals(user_id, status);

create table if not exists public.studyai_skill_registry (
  id uuid primary key default gen_random_uuid(),
  skill_key text not null,
  version integer not null check (version > 0),
  title text not null,
  description text not null default '',
  definition jsonb not null,
  test_report jsonb not null default '{}'::jsonb,
  source_proposal_id uuid references public.studyai_skill_proposals(id) on delete set null,
  is_active boolean not null default true,
  adopted_by uuid references auth.users(id) on delete set null,
  adopted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique(skill_key, version)
);

create index if not exists studyai_skill_registry_active_idx
  on public.studyai_skill_registry(skill_key, version desc)
  where is_active = true;

alter table public.studyai_skill_proposals enable row level security;
alter table public.studyai_skill_registry enable row level security;

drop policy if exists "Users can read own skill proposals"
  on public.studyai_skill_proposals;
create policy "Users can read own skill proposals"
  on public.studyai_skill_proposals for select
  to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can create own skill proposals"
  on public.studyai_skill_proposals;
create policy "Users can create own skill proposals"
  on public.studyai_skill_proposals for insert
  to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own skill proposals"
  on public.studyai_skill_proposals;
create policy "Users can update own skill proposals"
  on public.studyai_skill_proposals for update
  to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Authenticated users can read active skills"
  on public.studyai_skill_registry;
create policy "Authenticated users can read active skills"
  on public.studyai_skill_registry for select
  to authenticated using (is_active = true);
