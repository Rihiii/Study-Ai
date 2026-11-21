-- StudyAI self-development daily Cloudflare Workers AI Neurons budget.
-- The UTC day boundary corresponds to 09:00 in Japan (JST).
-- Actual usage is recorded from Cloudflare inference response usage.neurons.
-- Pending reservations prevent concurrent self-development calls from overspending.

create table if not exists public.cloudflare_ai_neuron_usage (
  event_id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  feature text not null,
  model text not null,
  neurons numeric not null default 0 check (neurons >= 0),
  prompt_tokens integer not null default 0 check (prompt_tokens >= 0),
  completion_tokens integer not null default 0 check (completion_tokens >= 0),
  output_characters integer,
  source text not null default 'automatic' check (source in ('automatic','manual_baseline')),
  status text not null default 'success' check (status in ('success','error')),
  created_at timestamptz not null default now()
);
create index if not exists cloudflare_ai_neuron_usage_created_at_idx
  on public.cloudflare_ai_neuron_usage (created_at desc);
create index if not exists cloudflare_ai_neuron_usage_user_created_idx
  on public.cloudflare_ai_neuron_usage (user_id, created_at desc);
alter table public.cloudflare_ai_neuron_usage enable row level security;
revoke all on public.cloudflare_ai_neuron_usage from anon, authenticated;
grant select on public.cloudflare_ai_neuron_usage to authenticated;
grant all on public.cloudflare_ai_neuron_usage to service_role;


create table if not exists public.cloudflare_ai_neuron_budget_reservations (
  reservation_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null check (feature in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation')),
  reserved_neurons numeric(14,6) not null check (reserved_neurons > 0),
  actual_neurons numeric(14,6),
  status text not null default 'reserved' check (status in ('reserved','settled','released','unverified')),
  model text,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create index if not exists cloudflare_neuron_budget_reservations_day_idx
  on public.cloudflare_ai_neuron_budget_reservations (created_at desc, status);
alter table public.cloudflare_ai_neuron_budget_reservations enable row level security;
revoke all on public.cloudflare_ai_neuron_budget_reservations from anon, authenticated;
grant all on public.cloudflare_ai_neuron_budget_reservations to service_role;

create index if not exists cloudflare_neuron_budget_reservations_user_idx
  on public.cloudflare_ai_neuron_budget_reservations (user_id, created_at desc);

drop policy if exists host_read_cloudflare_neuron_usage on public.cloudflare_ai_neuron_usage;
create policy host_read_cloudflare_neuron_usage
  on public.cloudflare_ai_neuron_usage
  for select to authenticated
  using ((select auth.uid()) = '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid);
grant select on public.cloudflare_ai_neuron_usage to authenticated;

drop policy if exists host_read_cloudflare_neuron_budget_reservations on public.cloudflare_ai_neuron_budget_reservations;
create policy host_read_cloudflare_neuron_budget_reservations
  on public.cloudflare_ai_neuron_budget_reservations
  for select to authenticated
  using ((select auth.uid()) = '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid);
grant select on public.cloudflare_ai_neuron_budget_reservations to authenticated;

create or replace function public.reserve_studyai_evolution_neurons(
  p_user_id uuid, p_feature text, p_estimated_tokens integer
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $function$
declare
  v_day_start timestamptz;
  v_reset_at timestamptz;
  v_used numeric := 0;
  v_reserved numeric := 0;
  v_ratio numeric := 0.85;
  v_estimate numeric := 0;
  v_remaining numeric := 0;
  v_reservation_id uuid := gen_random_uuid();
  v_uncertain boolean := false;
  v_limit constant numeric := 5000;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'service_role required';
  end if;
  if p_user_id <> '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid then
    raise exception 'host account only';
  end if;
  if p_feature not in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation') then
    raise exception 'unsupported self-development feature';
  end if;

  perform pg_advisory_xact_lock(hashtext('studyai_cloudflare_neuron_daily_budget'));
  v_day_start := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
  v_reset_at := v_day_start + interval '1 day';

  select coalesce(sum(neurons),0) into v_used
    from public.cloudflare_ai_neuron_usage
   where created_at >= v_day_start and source = 'automatic'
     and status in ('success','error')
     and feature in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation');

  select coalesce(sum(reserved_neurons),0), coalesce(bool_or(status = 'unverified'),false)
    into v_reserved, v_uncertain
    from public.cloudflare_ai_neuron_budget_reservations
   where created_at >= v_day_start and status in ('reserved','unverified')
     and feature in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation');

  select greatest(0.85, coalesce(avg(neurons / nullif((prompt_tokens + completion_tokens)::numeric,0)),0.57) * 1.5)
    into v_ratio
    from (
      select neurons, prompt_tokens, completion_tokens
        from public.cloudflare_ai_neuron_usage
       where source = 'automatic' and status = 'success'
         and feature in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation')
         and created_at >= now() - interval '30 days'
         and (prompt_tokens + completion_tokens) > 0
       order by created_at desc limit 30
    ) recent_usage;

  v_estimate := greatest(1, ceil(greatest(coalesce(p_estimated_tokens,0),1) * v_ratio));
  v_remaining := greatest(v_limit - v_used - v_reserved,0);

  if v_uncertain or v_used + v_reserved + v_estimate > v_limit then
    return jsonb_build_object(
      'allowed',false,
      'reason',case when v_uncertain then 'usage_unverified' else 'daily_neuron_limit' end,
      'limit_neurons',v_limit,'used_neurons',v_used,'reserved_neurons',v_reserved,
      'requested_reservation_neurons',v_estimate,'remaining_neurons',v_remaining,
      'usage_percent',least(100,round(((v_used + v_reserved) / v_limit) * 100,1)),
      'reset_at',v_reset_at,'timezone','UTC'
    );
  end if;

  insert into public.cloudflare_ai_neuron_budget_reservations
    (reservation_id,user_id,feature,reserved_neurons,status)
  values (v_reservation_id,p_user_id,p_feature,v_estimate,'reserved');

  return jsonb_build_object(
    'allowed',true,'reservation_id',v_reservation_id,'limit_neurons',v_limit,
    'used_neurons',v_used,'reserved_neurons',v_reserved + v_estimate,
    'requested_reservation_neurons',v_estimate,
    'remaining_neurons',greatest(v_limit - v_used - v_reserved - v_estimate,0),
    'usage_percent',least(100,round(((v_used + v_reserved + v_estimate) / v_limit) * 100,1)),
    'reset_at',v_reset_at,'timezone','UTC'
  );
end;
$function$;

create or replace function public.settle_studyai_evolution_neurons(
  p_reservation_id uuid, p_user_id uuid, p_model text,
  p_actual_neurons numeric default null, p_prompt_tokens integer default 0,
  p_completion_tokens integer default 0, p_output_characters integer default null,
  p_status text default 'success', p_uncertain boolean default false
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $function$
declare
  v_reservation public.cloudflare_ai_neuron_budget_reservations%rowtype;
  v_final_status text;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'service_role required';
  end if;
  if p_user_id <> '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid then
    raise exception 'host account only';
  end if;

  select * into v_reservation
    from public.cloudflare_ai_neuron_budget_reservations
   where reservation_id = p_reservation_id and user_id = p_user_id and status = 'reserved'
   for update;
  if not found then
    return jsonb_build_object('settled',false,'reason','reservation_not_found_or_already_finalized');
  end if;

  if p_uncertain then v_final_status := 'unverified';
  elsif coalesce(p_actual_neurons,0) > 0 then v_final_status := 'settled';
  else v_final_status := 'released';
  end if;

  update public.cloudflare_ai_neuron_budget_reservations
     set status = v_final_status,
         actual_neurons = case when p_actual_neurons > 0 then p_actual_neurons else null end,
         model = left(coalesce(p_model,''),160),
         settled_at = case when v_final_status in ('settled','released') then now() else null end
   where reservation_id = p_reservation_id;

  if p_actual_neurons > 0 then
    insert into public.cloudflare_ai_neuron_usage
      (user_id,feature,model,neurons,prompt_tokens,completion_tokens,output_characters,source,status)
    values
      (p_user_id,v_reservation.feature,left(coalesce(p_model,'unknown'),160),
       p_actual_neurons,greatest(coalesce(p_prompt_tokens,0),0),
       greatest(coalesce(p_completion_tokens,0),0),
       case when p_output_characters is null then null else greatest(p_output_characters,0) end,
       'automatic',case when p_status = 'success' then 'success' else 'error' end);
  end if;

  return jsonb_build_object('settled',true,'status',v_final_status,
    'actual_neurons',coalesce(p_actual_neurons,0),'reserved_neurons',v_reservation.reserved_neurons);
end;
$function$;

create or replace function public.get_cloudflare_neuron_usage_summary()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $function$
declare
  v_day_start timestamptz;
  v_reset_at timestamptz;
  v_today numeric := 0;
  v_total numeric := 0;
  v_today_count integer := 0;
  v_recent jsonb := '[]'::jsonb;
  v_self_development_today numeric := 0;
  v_self_development_reserved numeric := 0;
  v_self_development_uncertain boolean := false;
  v_limit constant numeric := 5000;
  v_remaining numeric := 0;
begin
  if lower(coalesce(auth.jwt() ->> 'email','')) <> '23j116@kaetsuariake.ed.jp' then
    raise exception 'host account only';
  end if;

  v_day_start := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
  v_reset_at := v_day_start + interval '1 day';

  select coalesce(sum(neurons),0),count(*) into v_today,v_today_count
    from public.cloudflare_ai_neuron_usage where created_at >= v_day_start;
  select coalesce(sum(neurons),0) into v_total from public.cloudflare_ai_neuron_usage;

  select coalesce(sum(neurons),0) into v_self_development_today
    from public.cloudflare_ai_neuron_usage
   where created_at >= v_day_start and source = 'automatic'
     and status in ('success','error')
     and feature in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation');

  select coalesce(sum(reserved_neurons),0),coalesce(bool_or(status = 'unverified'),false)
    into v_self_development_reserved,v_self_development_uncertain
    from public.cloudflare_ai_neuron_budget_reservations
   where created_at >= v_day_start and status in ('reserved','unverified')
     and feature in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation');

  v_remaining := greatest(v_limit - v_self_development_today - v_self_development_reserved,0);

  select coalesce(jsonb_agg(jsonb_build_object(
    'feature',feature,'model',model,'neurons',neurons,'prompt_tokens',prompt_tokens,
    'completion_tokens',completion_tokens,'output_characters',output_characters,
    'source',source,'status',status,'created_at',created_at
  ) order by created_at desc),'[]'::jsonb)
    into v_recent
    from (
      select feature,model,neurons,prompt_tokens,completion_tokens,output_characters,source,status,created_at
        from public.cloudflare_ai_neuron_usage order by created_at desc limit 30
    ) recent_events;

  return jsonb_build_object(
    'today_neurons',v_today,'total_neurons',v_total,'today_requests',v_today_count,
    'recent',v_recent,'updated_at',now(),'timezone','Asia/Tokyo',
    'reset_hour_jst',9,'reset_description','毎日 午前9:00（日本時間）',
    'self_development_limit_neurons',v_limit,
    'self_development_today_neurons',v_self_development_today,
    'self_development_reserved_neurons',v_self_development_reserved,
    'self_development_remaining_neurons',v_remaining,
    'self_development_usage_percent',least(100,round(((v_self_development_today + v_self_development_reserved) / v_limit) * 100,1)),
    'self_development_paused',(v_remaining <= 0 or v_self_development_uncertain),
    'self_development_pause_reason',case
      when v_self_development_uncertain then 'usage_unverified'
      when v_remaining <= 0 then 'daily_neuron_limit'
      else null end,
    'self_development_reset_at',v_reset_at,
    'self_development_timezone','UTC'
  );
end;
$function$;

revoke all on function public.reserve_studyai_evolution_neurons(uuid,text,integer) from public,anon,authenticated;
revoke all on function public.settle_studyai_evolution_neurons(uuid,uuid,text,numeric,integer,integer,integer,text,boolean) from public,anon,authenticated;
revoke all on function public.get_cloudflare_neuron_usage_summary() from public,anon;
grant execute on function public.reserve_studyai_evolution_neurons(uuid,text,integer) to service_role;
grant execute on function public.settle_studyai_evolution_neurons(uuid,uuid,text,numeric,integer,integer,integer,text,boolean) to service_role;
grant execute on function public.get_cloudflare_neuron_usage_summary() to authenticated;
alter function public.get_cloudflare_neuron_usage_summary() security invoker;
