-- StudyAI: host-only AI reports
-- Apply this migration in the Supabase SQL Editor if migrations are not auto-applied.

create table if not exists public.ai_reports (
  id uuid primary key default gen_random_uuid(),
  phrase text not null,
  sender_user_id uuid references auth.users(id) on delete set null,
  sender_email text,
  source text not null default 'chat_fallback_detection',
  created_at timestamptz not null default now()
);

create index if not exists ai_reports_created_at_idx
  on public.ai_reports (created_at desc);

alter table public.ai_reports enable row level security;

revoke all on table public.ai_reports from anon;
revoke all on table public.ai_reports from authenticated;
grant select on table public.ai_reports to authenticated;

drop policy if exists "Host account can read AI reports" on public.ai_reports;

create policy "Host account can read AI reports"
  on public.ai_reports
  for select
  to authenticated
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) =
    '23j116@kaetsuariake.ed.jp'
  );
