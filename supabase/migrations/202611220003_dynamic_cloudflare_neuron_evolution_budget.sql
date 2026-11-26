-- Dynamic self-development budget: reserve half of the Workers AI daily
-- allowance remaining after other StudyAI features have used their Neurons.
-- Self-development's own usage is excluded from the base calculation so its
-- cap does not shrink recursively as it consumes its own allocation.

create or replace function public.reserve_studyai_evolution_neurons(
  p_user_id uuid, p_feature text, p_estimated_tokens integer
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $function$
declare
  v_day_start timestamptz;
  v_reset_at timestamptz;
  v_other_used numeric := 0;
  v_used numeric := 0;
  v_reserved numeric := 0;
  v_ratio numeric := 0.57;
  v_estimate numeric := 0;
  v_limit numeric := 0;
  v_remaining numeric := 0;
  v_cloudflare_remaining numeric := 0;
  v_reservation_id uuid := gen_random_uuid();
  v_uncertain boolean := false;
  v_daily_limit_blocked boolean := false;
  v_daily_allowance constant numeric := 10000;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then raise exception 'service_role required'; end if;
  if p_user_id <> '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid then raise exception 'host account only'; end if;
  if p_feature not in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation') then raise exception 'unsupported self-development feature'; end if;

  perform pg_advisory_xact_lock(hashtext('studyai_cloudflare_neuron_daily_budget'));
  v_day_start := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
  v_reset_at := v_day_start + interval '1 day';

  select coalesce(sum(neurons),0) into v_other_used
    from public.cloudflare_ai_neuron_usage
   where created_at >= v_day_start
     and feature not in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation');

  select coalesce(sum(neurons),0) into v_used
    from public.cloudflare_ai_neuron_usage
   where created_at >= v_day_start and source = 'automatic' and status in ('success','error')
     and feature in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation');

  select coalesce(sum(reserved_neurons) filter (where status in ('reserved','unverified')),0),
         coalesce(bool_or(status = 'unverified'),false),
         coalesce(bool_or(status = 'blocked'),false)
    into v_reserved, v_uncertain, v_daily_limit_blocked
    from public.cloudflare_ai_neuron_budget_reservations
   where created_at >= v_day_start and status in ('reserved','unverified','blocked')
     and feature in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation');

  select greatest(0.85, coalesce(max(neurons / nullif((prompt_tokens + completion_tokens)::numeric,0)),0.57) * 1.5)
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

  v_limit := floor(greatest(v_daily_allowance - v_other_used,0) / 2);
  v_estimate := greatest(1, ceil(greatest(coalesce(p_estimated_tokens,0),1) * v_ratio));
  v_remaining := greatest(v_limit - v_used - v_reserved,0);
  v_cloudflare_remaining := greatest(v_daily_allowance - v_other_used - v_used - v_reserved,0);

  if v_uncertain or v_daily_limit_blocked or v_used + v_reserved + v_estimate > v_limit then
    if not v_uncertain and not v_daily_limit_blocked and v_used + v_reserved + v_estimate > v_limit then
      insert into public.cloudflare_ai_neuron_budget_reservations
        (user_id,feature,reserved_neurons,status,model)
      values (p_user_id,p_feature,v_estimate,'blocked','dynamic-daily-budget-estimate');
    end if;
    return jsonb_build_object('allowed',false,
      'reason',case when v_uncertain then 'usage_unverified' else 'daily_neuron_limit' end,
      'limit_neurons',v_limit,'used_neurons',v_used,'reserved_neurons',v_reserved,
      'other_features_today_neurons',v_other_used,
      'cloudflare_remaining_neurons',v_cloudflare_remaining,
      'requested_reservation_neurons',v_estimate,'remaining_neurons',v_remaining,
      'usage_percent',case when v_limit > 0 then least(100,round(((v_used + v_reserved) / v_limit) * 100,1)) else 100 end,
      'reset_at',v_reset_at,'timezone','UTC');
  end if;

  insert into public.cloudflare_ai_neuron_budget_reservations
    (reservation_id,user_id,feature,reserved_neurons,status)
  values (v_reservation_id,p_user_id,p_feature,v_estimate,'reserved');

  return jsonb_build_object('allowed',true,'reservation_id',v_reservation_id,'limit_neurons',v_limit,
    'used_neurons',v_used,'reserved_neurons',v_reserved + v_estimate,
    'other_features_today_neurons',v_other_used,
    'cloudflare_remaining_neurons',greatest(v_cloudflare_remaining - v_estimate,0),
    'requested_reservation_neurons',v_estimate,
    'remaining_neurons',greatest(v_limit - v_used - v_reserved - v_estimate,0),
    'usage_percent',case when v_limit > 0 then least(100,round(((v_used + v_reserved + v_estimate) / v_limit) * 100,1)) else 100 end,
    'reset_at',v_reset_at,'timezone','UTC');
end;
$function$;

create or replace function public.get_cloudflare_neuron_usage_summary()
returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $function$
declare
  v_day_start timestamptz;
  v_reset_at timestamptz;
  v_today numeric := 0;
  v_total numeric := 0;
  v_today_count integer := 0;
  v_recent jsonb := '[]'::jsonb;
  v_other_today numeric := 0;
  v_self_development_today numeric := 0;
  v_self_development_reserved numeric := 0;
  v_self_development_uncertain boolean := false;
  v_daily_limit_blocked boolean := false;
  v_daily_allowance constant numeric := 10000;
  v_limit numeric := 0;
  v_remaining numeric := 0;
  v_cloudflare_remaining numeric := 0;
begin
  if lower(coalesce(auth.jwt() ->> 'email','')) <> '23j116@kaetsuariake.ed.jp' then
    raise exception 'host account only';
  end if;

  v_day_start := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
  v_reset_at := v_day_start + interval '1 day';

  select coalesce(sum(neurons),0),count(*) into v_today,v_today_count
    from public.cloudflare_ai_neuron_usage where created_at >= v_day_start;
  select coalesce(sum(neurons),0) into v_total from public.cloudflare_ai_neuron_usage;

  select coalesce(sum(neurons),0) into v_other_today
    from public.cloudflare_ai_neuron_usage
   where created_at >= v_day_start
     and feature not in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation');

  select coalesce(sum(neurons),0) into v_self_development_today
    from public.cloudflare_ai_neuron_usage
   where created_at >= v_day_start and source = 'automatic'
     and status in ('success','error')
     and feature in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation');

  select coalesce(sum(reserved_neurons) filter (where status in ('reserved','unverified')),0),
         coalesce(bool_or(status = 'unverified'),false),
         coalesce(bool_or(status = 'blocked'),false)
    into v_self_development_reserved,v_self_development_uncertain,v_daily_limit_blocked
    from public.cloudflare_ai_neuron_budget_reservations
   where created_at >= v_day_start and status in ('reserved','unverified','blocked')
     and feature in ('mentor_analysis','mentor_counterargument','mentor_improvement_plan','mentor_skill_generation');

  v_limit := floor(greatest(v_daily_allowance - v_other_today,0) / 2);
  v_remaining := greatest(v_limit - v_self_development_today - v_self_development_reserved,0);
  v_cloudflare_remaining := greatest(v_daily_allowance - v_other_today - v_self_development_today - v_self_development_reserved,0);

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
    'self_development_usage_percent',case when v_limit > 0 then least(100,round(((v_self_development_today + v_self_development_reserved) / v_limit) * 100,1)) else 100 end,
    'other_features_today_neurons',v_other_today,
    'cloudflare_daily_allowance_neurons',v_daily_allowance,
    'cloudflare_remaining_neurons',v_cloudflare_remaining,
    'self_development_paused',(v_limit <= 0 or v_remaining <= 0 or v_self_development_uncertain or v_daily_limit_blocked),
    'self_development_pause_reason',case
      when v_self_development_uncertain then 'usage_unverified'
      when v_daily_limit_blocked or v_remaining <= 0 or v_limit <= 0 then 'daily_neuron_limit'
      else null end,
    'self_development_reset_at',v_reset_at,
    'self_development_timezone','UTC'
  );
end;
$function$;

revoke all on function public.reserve_studyai_evolution_neurons(uuid,text,integer) from public,anon,authenticated;
revoke all on function public.get_cloudflare_neuron_usage_summary() from public,anon;
grant execute on function public.reserve_studyai_evolution_neurons(uuid,text,integer) to service_role;
grant execute on function public.get_cloudflare_neuron_usage_summary() to authenticated;
