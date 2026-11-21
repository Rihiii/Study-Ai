-- Add Cloudflare Workers AI as a tracked provider in the host API dashboard.
-- Existing request rows remain intact; provider identity is inferred from the model prefix.

do $$
declare
  v_definition text;
  v_original text;
begin
  select pg_get_functiondef('public.get_gemini_usage_summary()'::regprocedure)
    into v_definition;

  -- Idempotent: direct deployment may have already applied this function update.
  if position('cloudflare:%' in v_definition) > 0 then
    return;
  end if;

  v_original := 'case when lower(model) like ''groq:%'' then ''groq'' else ''gemini'' end';
  if position(v_original in v_definition) = 0 then
    raise exception 'Expected provider grouping expression was not found in get_gemini_usage_summary()';
  end if;

  v_definition := replace(
    v_definition,
    v_original,
    'case when lower(model) like ''cloudflare:%'' then ''cloudflare'' when lower(model) like ''groq:%'' then ''groq'' else ''gemini'' end'
  );

  execute v_definition;
end $$;
