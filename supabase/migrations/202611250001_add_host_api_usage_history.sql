-- Host-only API request history for StudyAI.
-- The SECURITY DEFINER implementation stays in a non-exposed schema.
-- The public RPC is SECURITY INVOKER and only delegates to that protected function.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.get_gemini_usage_history()
returns table (
  request_id uuid,
  feature text,
  provider text,
  model text,
  status text,
  prompt_tokens integer,
  output_tokens integer,
  provider_status integer,
  error_code text,
  created_at timestamptz,
  account_email text,
  account_label text
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private
as $$
begin
  if auth.uid() is null
     or lower(coalesce(auth.jwt() ->> 'email', '')) <> '23j116@kaetsuariake.ed.jp' then
    raise exception 'host account only';
  end if;

  return query
  select
    e.request_id,
    e.feature,
    case
      when e.model ilike 'groq:%' then 'groq'
      when e.model ilike 'cloudflare:%' then 'cloudflare'
      else 'gemini'
    end as provider,
    e.model,
    e.status,
    e.prompt_tokens,
    e.output_tokens,
    e.provider_status,
    e.error_code,
    e.created_at,
    u.email::text as account_email,
    coalesce(
      nullif(u.raw_user_meta_data ->> 'full_name', ''),
      nullif(u.raw_user_meta_data ->> 'name', ''),
      u.email
    )::text as account_label
  from public.gemini_api_usage_events e
  left join auth.users u on u.id = e.user_id
  order by e.created_at desc
  limit 200;
end;
$$;

revoke all on function private.get_gemini_usage_history() from public, anon;
grant execute on function private.get_gemini_usage_history() to authenticated;

create or replace function public.get_gemini_usage_history()
returns table (
  request_id uuid,
  feature text,
  provider text,
  model text,
  status text,
  prompt_tokens integer,
  output_tokens integer,
  provider_status integer,
  error_code text,
  created_at timestamptz,
  account_email text,
  account_label text
)
language sql
security invoker
set search_path = public, pg_temp
as $$
  select *
  from private.get_gemini_usage_history();
$$;

revoke all on function public.get_gemini_usage_history() from public, anon;
grant execute on function public.get_gemini_usage_history() to authenticated;
