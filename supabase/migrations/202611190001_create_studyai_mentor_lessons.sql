-- Gemini mentor knowledge is user-scoped and never treated as permanent truth.
create table if not exists public.studyai_mentor_lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  domain text not null default 'overall',
  title text not null,
  lesson jsonb not null default '{}'::jsonb,
  status text not null default 'needs_review'
    check (status in ('needs_review','testing','provisionally_adopted','verified','rejected','retest')),
  critique text not null default '',
  evidence jsonb not null default '{}'::jsonb,
  outcome jsonb not null default '{}'::jsonb,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists studyai_mentor_lessons_user_created_idx
  on public.studyai_mentor_lessons(user_id, created_at desc);
alter table public.studyai_mentor_lessons enable row level security;
drop policy if exists "Users can read their mentor lessons" on public.studyai_mentor_lessons;
create policy "Users can read their mentor lessons" on public.studyai_mentor_lessons
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can create their mentor lessons" on public.studyai_mentor_lessons;
create policy "Users can create their mentor lessons" on public.studyai_mentor_lessons
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their mentor lessons" on public.studyai_mentor_lessons;
create policy "Users can update their mentor lessons" on public.studyai_mentor_lessons
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.studyai_mentor_lessons to authenticated;
revoke all on public.studyai_mentor_lessons from anon;
