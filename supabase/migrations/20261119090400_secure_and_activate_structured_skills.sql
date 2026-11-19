-- Secure StudyAI structured skill lifecycle.
-- Only the host account can create, test, publish, activate, or deactivate shared skills.
-- Regular authenticated users can read active skill definitions only.

do $$
begin
  if not exists (select 1 from auth.users where id = '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid) then
    raise exception 'StudyAI host account was not found; aborting skill security migration';
  end if;
end $$;

alter table public.studyai_skill_proposals enable row level security;
alter table public.studyai_skill_registry enable row level security;

drop policy if exists "Users can read own skill proposals" on public.studyai_skill_proposals;
drop policy if exists "Users can create own skill proposals" on public.studyai_skill_proposals;
drop policy if exists "Users can update own skill proposals" on public.studyai_skill_proposals;
drop policy if exists "Authenticated users can read active skills" on public.studyai_skill_registry;
drop policy if exists "Authenticated users can read active approved skills" on public.studyai_skill_registry;
drop policy if exists "Users can adopt own approved skills" on public.studyai_skill_registry;

create policy "Host can read skill proposals"
  on public.studyai_skill_proposals for select to authenticated
  using ((select auth.uid()) = '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid);

create policy "Authenticated users can read active skills or host can read history"
  on public.studyai_skill_registry for select to authenticated
  using (is_active = true or (select auth.uid()) = '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid);

revoke all on table public.studyai_skill_proposals from anon, authenticated;
revoke all on table public.studyai_skill_registry from anon, authenticated;
grant select on table public.studyai_skill_proposals to authenticated;
grant select on table public.studyai_skill_registry to authenticated;

create or replace function public.create_studyai_skill_proposal(
  p_skill_key text,
  p_title text,
  p_description text,
  p_definition jsonb,
  p_test_cases jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.studyai_skill_proposals%rowtype;
begin
  if (select auth.uid()) is distinct from '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid then
    raise exception 'host account only';
  end if;
  if p_skill_key !~ '^[a-z][a-z0-9_]{2,79}$' then raise exception 'skill_key format is invalid'; end if;
  if length(trim(coalesce(p_title,''))) not between 1 and 120 then raise exception 'title must be 1-120 characters'; end if;
  if length(coalesce(p_description,'')) > 500 then raise exception 'description is too long'; end if;
  if p_definition is null or jsonb_typeof(p_definition) is distinct from 'object'
     or p_definition->>'kind' <> 'phrase_response'
     or (p_definition - array['kind','triggerPhrases','response']) <> '{}'::jsonb
     or jsonb_typeof(p_definition->'triggerPhrases') is distinct from 'array'
     or jsonb_array_length(p_definition->'triggerPhrases') not between 1 and 30
     or jsonb_typeof(p_definition->'response') is distinct from 'string'
     or length(trim(p_definition->>'response')) not between 1 and 1200 then
    raise exception 'unsupported or invalid structured skill definition';
  end if;
  if p_test_cases is null or jsonb_typeof(p_test_cases) is distinct from 'array'
     or jsonb_array_length(p_test_cases) not between 1 and 100 then
    raise exception 'test_cases must contain 1-100 cases';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_definition->'triggerPhrases') item
    where jsonb_typeof(item) <> 'string' or length(trim(item#>>'{}')) not between 1 and 80
  ) then raise exception 'trigger phrase is invalid'; end if;

  insert into public.studyai_skill_proposals
    (user_id, proposal_type, skill_key, title, description, definition, test_cases, status)
  values
    ('61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid, 'structured_skill',
     p_skill_key, trim(p_title), coalesce(p_description,''), p_definition, p_test_cases, 'pending')
  returning * into v_row;
  return to_jsonb(v_row);
end;
$$;

create or replace function public.test_studyai_skill_proposal(p_proposal_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_proposal public.studyai_skill_proposals%rowtype;
  v_test jsonb;
  v_trigger jsonb;
  v_input text;
  v_trigger_text text;
  v_response text;
  v_actual boolean;
  v_expected boolean;
  v_case_ok boolean;
  v_passed integer := 0;
  v_failed integer := 0;
  v_results jsonb := '[]'::jsonb;
  v_report jsonb;
  v_index integer := 0;
begin
  if (select auth.uid()) is distinct from '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid then
    raise exception 'host account only';
  end if;
  select * into v_proposal from public.studyai_skill_proposals where id = p_proposal_id for update;
  if not found then raise exception 'skill proposal not found'; end if;

  update public.studyai_skill_proposals set status='testing', updated_at=now() where id=p_proposal_id;

  if v_proposal.definition is null or jsonb_typeof(v_proposal.definition) is distinct from 'object'
     or v_proposal.definition->>'kind' <> 'phrase_response'
     or (v_proposal.definition - array['kind','triggerPhrases','response']) <> '{}'::jsonb
     or jsonb_typeof(v_proposal.definition->'triggerPhrases') is distinct from 'array'
     or jsonb_array_length(v_proposal.definition->'triggerPhrases') not between 1 and 30
     or jsonb_typeof(v_proposal.definition->'response') is distinct from 'string'
     or length(trim(v_proposal.definition->>'response')) not between 1 and 1200
     or v_proposal.test_cases is null or jsonb_typeof(v_proposal.test_cases) is distinct from 'array'
     or jsonb_array_length(v_proposal.test_cases) not between 1 and 100 then
    v_report := jsonb_build_object('passed',false,'total',0,'passedCount',0,'failedCount',1,
      'results',jsonb_build_array(jsonb_build_object('name','定義検査','passed',false,'errors',jsonb_build_array('スキル定義またはテストケース形式が不正です。'))));
    update public.studyai_skill_proposals set status='failed', validation_report=v_report, updated_at=now() where id=p_proposal_id;
    return v_report;
  end if;

  v_response := v_proposal.definition->>'response';
  for v_test in select value from jsonb_array_elements(v_proposal.test_cases) loop
    v_index := v_index + 1;
    v_case_ok := true;
    if jsonb_typeof(v_test) <> 'object'
       or jsonb_typeof(v_test->'input') <> 'string'
       or jsonb_typeof(v_test->'expectedMatch') <> 'boolean' then
      v_case_ok := false;
      v_results := v_results || jsonb_build_array(jsonb_build_object('name','テスト '||v_index,'passed',false,'errors',jsonb_build_array('input または expectedMatch が不正です。')));
    else
      v_input := lower(regexp_replace(normalize(v_test->>'input', NFKC), '[[:space:][:punct:]]+', '', 'g'));
      v_actual := false;
      for v_trigger in select value from jsonb_array_elements(v_proposal.definition->'triggerPhrases') loop
        v_trigger_text := lower(regexp_replace(normalize(v_trigger#>>'{}', NFKC), '[[:space:][:punct:]]+', '', 'g'));
        if length(v_trigger_text) > 0 and strpos(v_input, v_trigger_text) > 0 then
          v_actual := true;
          exit;
        end if;
      end loop;
      v_expected := (v_test->>'expectedMatch')::boolean;
      if v_actual <> v_expected then v_case_ok := false; end if;
      if v_test ? 'expectedResponseContains'
         and (not v_actual or strpos(v_response, v_test->>'expectedResponseContains') = 0) then
        v_case_ok := false;
      end if;
      if v_case_ok then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1;
      end if;
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'name',coalesce(v_test->>'name','テスト '||v_index),
        'input',v_test->>'input','matched',v_actual,'passed',v_case_ok,
        'errors',case when v_case_ok then '[]'::jsonb else jsonb_build_array('期待した一致判定または回答内容と異なります。') end
      ));
    end if;
    if not v_case_ok and (v_test is null or jsonb_typeof(v_test) <> 'object' or jsonb_typeof(v_test->'input') <> 'string' or jsonb_typeof(v_test->'expectedMatch') <> 'boolean') then
      v_failed := v_failed + 1;
    end if;
  end loop;

  v_report := jsonb_build_object(
    'passed',v_failed=0 and v_passed>0,
    'total',v_passed+v_failed,
    'passedCount',v_passed,
    'failedCount',v_failed,
    'results',v_results,
    'testedAt',now()
  );
  update public.studyai_skill_proposals
     set status=case when (v_report->>'passed')::boolean then 'passed' else 'failed' end,
         validation_report=v_report, updated_at=now()
   where id=p_proposal_id;
  return v_report;
end;
$$;

create or replace function public.adopt_studyai_skill_proposal(p_proposal_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_proposal public.studyai_skill_proposals%rowtype;
  v_version integer;
  v_registry public.studyai_skill_registry%rowtype;
begin
  if (select auth.uid()) is distinct from '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid then
    raise exception 'host account only';
  end if;
  select * into v_proposal from public.studyai_skill_proposals where id=p_proposal_id for update;
  if not found then raise exception 'skill proposal not found'; end if;
  if v_proposal.status <> 'passed'
     or coalesce((v_proposal.validation_report->>'passed')::boolean,false) is not true
     or coalesce((v_proposal.validation_report->>'total')::integer,0) < 1
     or coalesce((v_proposal.validation_report->>'failedCount')::integer,1) <> 0 then
    raise exception 'skill must pass independent server-side tests before adoption';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_proposal.skill_key));
  select coalesce(max(version),0)+1 into v_version
    from public.studyai_skill_registry where skill_key=v_proposal.skill_key;
  update public.studyai_skill_registry set is_active=false where skill_key=v_proposal.skill_key;
  insert into public.studyai_skill_registry
    (skill_key,version,title,description,definition,test_report,source_proposal_id,is_active,adopted_by)
  values
    (v_proposal.skill_key,v_version,v_proposal.title,v_proposal.description,v_proposal.definition,
     v_proposal.validation_report,v_proposal.id,true,'61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid)
  returning * into v_registry;
  update public.studyai_skill_proposals set status='approved', updated_at=now() where id=p_proposal_id;
  return jsonb_build_object('id',v_registry.id,'skill_key',v_registry.skill_key,'version',v_registry.version,'is_active',v_registry.is_active);
end;
$$;

create or replace function public.set_studyai_skill_version_active(p_registry_id uuid,p_active boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_row public.studyai_skill_registry%rowtype;
begin
  if (select auth.uid()) is distinct from '61e80743-15a3-4618-b69c-d494b4c8aeb0'::uuid then
    raise exception 'host account only';
  end if;
  select * into v_row from public.studyai_skill_registry where id=p_registry_id for update;
  if not found then raise exception 'skill version not found'; end if;
  if p_active then
    update public.studyai_skill_registry set is_active=false where skill_key=v_row.skill_key;
  end if;
  update public.studyai_skill_registry set is_active=p_active where id=p_registry_id returning * into v_row;
  return jsonb_build_object('id',v_row.id,'skill_key',v_row.skill_key,'version',v_row.version,'is_active',v_row.is_active);
end;
$$;

revoke all on function public.create_studyai_skill_proposal(text,text,text,jsonb,jsonb) from public, anon;
revoke all on function public.test_studyai_skill_proposal(uuid) from public, anon;
revoke all on function public.adopt_studyai_skill_proposal(uuid) from public, anon;
revoke all on function public.set_studyai_skill_version_active(uuid,boolean) from public, anon;
grant execute on function public.create_studyai_skill_proposal(text,text,text,jsonb,jsonb) to authenticated;
grant execute on function public.test_studyai_skill_proposal(uuid) to authenticated;
grant execute on function public.adopt_studyai_skill_proposal(uuid) to authenticated;
grant execute on function public.set_studyai_skill_version_active(uuid,boolean) to authenticated;
