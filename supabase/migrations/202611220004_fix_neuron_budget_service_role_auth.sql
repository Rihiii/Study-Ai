-- Fix service-role RPC authorization for the Neurons budget manager.
-- Supabase secret API keys are authorized by PostgREST role grants, but do not
-- consistently populate request.jwt.claim.role. EXECUTE grants are the
-- authoritative boundary; keep these SECURITY DEFINER RPCs service_role-only.

do $$
declare
  v_oid regprocedure;
  v_def text;
begin
  v_oid := 'public.reserve_studyai_evolution_neurons(uuid,text,integer)'::regprocedure;
  v_def := pg_get_functiondef(v_oid);
  v_def := replace(v_def,
    '  if coalesce(current_setting(''request.jwt.claim.role'', true), '''') <> ''service_role'' then raise exception ''service_role required''; end if;',
    '  -- Access is restricted by EXECUTE privilege to service_role; API-key JWT role is not reliably exposed as request.jwt.claim.role.');
  if position('service_role required' in v_def) > 0 then raise exception 'reserve role guard replacement failed'; end if;
  execute v_def;

  v_oid := 'public.settle_studyai_evolution_neurons(uuid,uuid,text,numeric,integer,integer,integer,text,boolean)'::regprocedure;
  v_def := pg_get_functiondef(v_oid);
  v_def := replace(v_def,
    '  if coalesce(current_setting(''request.jwt.claim.role'', true), '''') <> ''service_role'' then' || E'\n' ||
    '    raise exception ''service_role required'';' || E'\n' ||
    '  end if;',
    '  -- Access is restricted by EXECUTE privilege to service_role; API-key JWT role is not reliably exposed as request.jwt.claim.role.');
  if position('service_role required' in v_def) > 0 then raise exception 'settle role guard replacement failed'; end if;
  execute v_def;
end $$;

revoke all on function public.reserve_studyai_evolution_neurons(uuid,text,integer) from public, anon, authenticated;
grant execute on function public.reserve_studyai_evolution_neurons(uuid,text,integer) to service_role;
revoke all on function public.settle_studyai_evolution_neurons(uuid,uuid,text,numeric,integer,integer,integer,text,boolean) from public, anon, authenticated;
grant execute on function public.settle_studyai_evolution_neurons(uuid,uuid,text,numeric,integer,integer,integer,text,boolean) to service_role;