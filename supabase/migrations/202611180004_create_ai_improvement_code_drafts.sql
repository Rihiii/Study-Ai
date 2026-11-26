-- StudyAI Step 4 / Stage 4: generated code drafts for human review only.
-- Drafts are stored for inspection; no source file is modified by this table.

create table if not exists public.ai_improvement_code_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  proposal_id uuid not null references public.ai_improvement_proposals(id) on delete cascade,
  file_path text not null,
  proposed_code text not null,
  validation_status text not null default 'ready'
    check (validation_status in ('ready', 'caution', 'blocked')),
  validation_report jsonb not null default '{}'::jsonb,
  status text not null default 'draft'
    check (status in ('draft', 'reviewed', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_improvement_code_drafts_user_created_idx
  on public.ai_improvement_code_drafts (user_id, created_at desc);
create index if not exists ai_improvement_code_drafts_proposal_idx
  on public.ai_improvement_code_drafts (proposal_id, created_at desc);

alter table public.ai_improvement_code_drafts enable row level security;

drop policy if exists "Users can read their own code drafts" on public.ai_improvement_code_drafts;
create policy "Users can read their own code drafts"
  on public.ai_improvement_code_drafts for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own code drafts" on public.ai_improvement_code_drafts;
create policy "Users can create their own code drafts"
  on public.ai_improvement_code_drafts for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.ai_improvement_proposals p
      where p.id = proposal_id and p.user_id = auth.uid() and p.status = 'approved'
    )
  );

drop policy if exists "Users can update their own code drafts" on public.ai_improvement_code_drafts;
create policy "Users can update their own code drafts"
  on public.ai_improvement_code_drafts for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.ai_improvement_code_drafts to authenticated;
revoke all on public.ai_improvement_code_drafts from anon;
