-- StudyAI Gemini API usage manager
-- Track all Gemini requests server-side and enforce safe app-level quota limits.

create table if not exists public.gemini_api_usage_events (
  request_id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  feature text not null,
  model text not null,
  status text not null default 'reserved'
    check (status in ('reserved', 'success', 'error', 'blocked')),
  prompt_tokens integer not null default 0 check (prompt_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  provider_status integer,
  error_code text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists gemini_api_usage_events_created_at_idx on public.gemini_api_usage_events (created_at desc);
create index if not exists gemini_api_usage_events_feature_created_at_idx on public.gemini_api_usage_events (feature, created_at desc);

create table if not exists public.gemini_api_usage_limits (
  singleton boolean primary key default true check (singleton),
  provider_rpm_limit integer not null default 20,
  provider_tpm_limit bigint not null default 500000,
  provider_rpd_limit integer not null default 500,
  app_rpm_limit integer not null default 18,
  app_tpm_limit bigint not null default 450000,
  app_rpd_limit integer not null default 450,
  updated_at timestamptz not null default now()
);
insert into public.gemini_api_usage_limits (singleton) values (true) on conflict (singleton) do nothing;

alter table public.gemini_api_usage_events enable row level security;
alter table public.gemini_api_usage_limits enable row level security;
revoke all on public.gemini_api_usage_events from anon, authenticated;
revoke all on public.gemini_api_usage_limits from anon, authenticated;
grant all on public.gemini_api_usage_events to service_role;
grant all on public.gemini_api_usage_limits to service_role;

create or replace function public.reserve_gemini_api_request(
  p_user_id uuid, p_feature text, p_model text, p_estimated_input_tokens integer default 0
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_limits public.gemini_api_usage_limits%rowtype;
  v_minute_start timestamptz := now() - interval '1 minute';
  v_day_start timestamptz;
  v_minute_requests integer := 0;
  v_day_requests integer := 0;
  v_minute_tokens bigint := 0;
  v_request_id uuid := gen_random_uuid();
  v_reason text := null;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'service_role required'; end if;
  perform pg_advisory_xact_lock(hashtext('studyai_gemini_api_global_quota'));
  select * into v_limits from public.gemini_api_usage_limits where singleton = true;
  if not found then raise exception 'Gemini API limits are not configured'; end if;
  v_day_start := date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles';

  select count(*) filter (where created_at >= v_minute_start),
         count(*) filter (where created_at >= v_day_start),
         coalesce(sum(prompt_tokens) filter (where created_at >= v_minute_start), 0)
    into v_minute_requests, v_day_requests, v_minute_tokens
    from public.gemini_api_usage_events
   where status in ('reserved', 'success', 'error');

  if v_day_requests >= v_limits.app_rpd_limit then v_reason := 'rpd';
  elsif v_minute_requests >= v_limits.app_rpm_limit then v_reason := 'rpm';
  elsif v_minute_tokens + greatest(coalesce(p_estimated_input_tokens, 0), 0) > v_limits.app_tpm_limit then v_reason := 'tpm';
  end if;

  if v_reason is not null then
    insert into public.gemini_api_usage_events (request_id,user_id,feature,model,status,error_code)
    values (v_request_id,p_user_id,left(coalesce(p_feature,'unknown'),80),left(coalesce(p_model,'unknown'),120),'blocked','APP_LIMIT_'||upper(v_reason));
    return jsonb_build_object('allowed',false,'reason',v_reason,'request_id',v_request_id,
      'minute_requests',v_minute_requests,'day_requests',v_day_requests,'minute_input_tokens',v_minute_tokens,
      'app_limits',jsonb_build_object('rpm',v_limits.app_rpm_limit,'tpm',v_limits.app_tpm_limit,'rpd',v_limits.app_rpd_limit),
      'provider_limits',jsonb_build_object('rpm',v_limits.provider_rpm_limit,'tpm',v_limits.provider_tpm_limit,'rpd',v_limits.provider_rpd_limit));
  end if;

  insert into public.gemini_api_usage_events (request_id,user_id,feature,model,status,prompt_tokens)
  values (v_request_id,p_user_id,left(coalesce(p_feature,'unknown'),80),left(coalesce(p_model,'unknown'),120),'reserved',greatest(coalesce(p_estimated_input_tokens,0),0));
  return jsonb_build_object('allowed',true,'request_id',v_request_id,'minute_requests',v_minute_requests+1,
    'day_requests',v_day_requests+1,'minute_input_tokens',v_minute_tokens+greatest(coalesce(p_estimated_input_tokens,0),0),
    'app_limits',jsonb_build_object('rpm',v_limits.app_rpm_limit,'tpm',v_limits.app_tpm_limit,'rpd',v_limits.app_rpd_limit),
    'provider_limits',jsonb_build_object('rpm',v_limits.provider_rpm_limit,'tpm',v_limits.provider_tpm_limit,'rpd',v_limits.provider_rpd_limit));
end;
$$;

create or replace function public.complete_gemini_api_request(
  p_request_id uuid, p_status text, p_prompt_tokens integer default null, p_output_tokens integer default 0,
  p_provider_status integer default null, p_error_code text default null
) returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_updated integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'service_role required'; end if;
  update public.gemini_api_usage_events
     set status = case when p_status = 'success' then 'success' else 'error' end,
         prompt_tokens = case when p_prompt_tokens is not null and p_prompt_tokens >= 0 then p_prompt_tokens else prompt_tokens end,
         output_tokens = greatest(coalesce(p_output_tokens,0),0),
         provider_status = p_provider_status, error_code = left(p_error_code,120), completed_at = now()
   where request_id = p_request_id and status = 'reserved';
  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

create or replace function public.get_gemini_usage_summary()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_limits public.gemini_api_usage_limits%rowtype;
  v_day_start timestamptz;
  v_today_requests integer := 0;
  v_today_success integer := 0;
  v_today_errors integer := 0;
  v_today_blocked integer := 0;
  v_minute_requests integer := 0;
  v_minute_input_tokens bigint := 0;
  v_features jsonb := '[]'::jsonb;
  v_recent jsonb := '[]'::jsonb;
begin
  if lower(coalesce(auth.jwt() ->> 'email','')) <> '23j116@kaetsuariake.ed.jp' then raise exception 'host account only'; end if;
  select * into v_limits from public.gemini_api_usage_limits where singleton = true;
  v_day_start := date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles';

  select count(*) filter (where status in ('reserved','success','error')),
         count(*) filter (where status='success'), count(*) filter (where status='error'),
         count(*) filter (where status='blocked')
    into v_today_requests,v_today_success,v_today_errors,v_today_blocked
    from public.gemini_api_usage_events where created_at >= v_day_start;

  select count(*) filter (where status in ('reserved','success','error')),
         coalesce(sum(prompt_tokens) filter (where status in ('reserved','success','error')),0)
    into v_minute_requests,v_minute_input_tokens
    from public.gemini_api_usage_events where created_at >= now()-interval '1 minute';

  select coalesce(jsonb_agg(jsonb_build_object('feature',feature,'requests',requests,'success',successes,'errors',errors) order by requests desc),'[]'::jsonb)
    into v_features
    from (
      select feature,count(*) filter (where status in ('reserved','success','error')) as requests,
             count(*) filter (where status='success') as successes,count(*) filter (where status='error') as errors
        from public.gemini_api_usage_events where created_at >= v_day_start group by feature
    ) grouped_features;

  select coalesce(jsonb_agg(jsonb_build_object('feature',feature,'model',model,'status',status,'prompt_tokens',prompt_tokens,
    'output_tokens',output_tokens,'provider_status',provider_status,'error_code',error_code,'created_at',created_at) order by created_at desc),'[]'::jsonb)
    into v_recent
    from (select feature,model,status,prompt_tokens,output_tokens,provider_status,error_code,created_at
            from public.gemini_api_usage_events order by created_at desc limit 30) recent_events;

  return jsonb_build_object(
    'timezone','America/Los_Angeles',
    'limits',jsonb_build_object('provider_rpm',v_limits.provider_rpm_limit,'provider_tpm',v_limits.provider_tpm_limit,
      'provider_rpd',v_limits.provider_rpd_limit,'app_rpm',v_limits.app_rpm_limit,'app_tpm',v_limits.app_tpm_limit,'app_rpd',v_limits.app_rpd_limit),
    'today',jsonb_build_object('requests',v_today_requests,'success',v_today_success,'errors',v_today_errors,'blocked',v_today_blocked,
      'remaining',greatest(v_limits.app_rpd_limit-v_today_requests,0),'percent',least(100,round((v_today_requests::numeric/greatest(v_limits.app_rpd_limit,1))*100))),
    'minute',jsonb_build_object('requests',v_minute_requests,'input_tokens',v_minute_input_tokens,
      'rpm_remaining',greatest(v_limits.app_rpm_limit-v_minute_requests,0),'tpm_remaining',greatest(v_limits.app_tpm_limit-v_minute_input_tokens,0)),
    'features',v_features,'recent',v_recent,'updated_at',now());
end;
$$;

revoke all on function public.reserve_gemini_api_request(uuid,text,text,integer) from public,anon,authenticated;
revoke all on function public.complete_gemini_api_request(uuid,text,integer,integer,integer,text) from public,anon,authenticated;
revoke all on function public.get_gemini_usage_summary() from public,anon;
grant execute on function public.reserve_gemini_api_request(uuid,text,text,integer) to service_role;
grant execute on function public.complete_gemini_api_request(uuid,text,integer,integer,integer,text) to service_role;
grant execute on function public.get_gemini_usage_summary() to authenticated;
