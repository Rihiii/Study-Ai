create or replace function public.get_gemini_usage_history()
returns table (
  request_id uuid,
  feature text,
  model text,
  provider text,
  status text,
  prompt_tokens integer,
  output_tokens integer,
  provider_status integer,
  error_code text,
  created_at timestamptz,
  completed_at timestamptz,
  account_email text,
  account_label text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> '23j116@kaetsuariake.ed.jp' then
    raise exception 'host account only';
  end if;

  return query
  select
    e.request_id,
    e.feature::text,
    e.model::text,
    case
      when lower(e.model) like 'cloudflare:%' then 'cloudflare'
      when lower(e.model) like 'groq:%' then 'groq'
      else 'gemini'
    end::text as provider,
    e.status::text,
    e.prompt_tokens,
    e.output_tokens,
    e.provider_status,
    e.error_code::text,
    e.created_at,
    e.completed_at,
    coalesce(u.email::text, '不明（アカウント情報なし）') as account_email,
    case
      when lower(coalesce(u.email, '')) = '23j116@kaetsuariake.ed.jp' then 'ホストアカウント'
      when u.id is null then '不明なアカウント'
      else '一般ユーザー'
    end::text as account_label
  from public.gemini_api_usage_events e
  left join auth.users u on u.id = e.user_id
  order by e.created_at desc
  limit 200;
end;
$$;

revoke all on function public.get_gemini_usage_history() from public, anon;
grant execute on function public.get_gemini_usage_history() to authenticated;
