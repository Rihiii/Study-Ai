-- StudyAI が Gemini から学んだ一般的なフレーズ対応知識を保存する。
-- 個人の会話履歴は保存せず、教育・一般知識の短い対応ルールだけを共有する。
create table if not exists public.studyai_phrase_knowledge (
  id uuid primary key default gen_random_uuid(),
  normalized_phrase text not null unique,
  trigger_phrases text[] not null default '{}',
  response_rule text not null,
  answer text not null,
  keywords text[] not null default '{}',
  confidence text not null default 'medium',
  model_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists studyai_phrase_knowledge_trigger_phrases_gin
  on public.studyai_phrase_knowledge using gin (trigger_phrases);

alter table public.studyai_phrase_knowledge enable row level security;

-- 読み書きは認証済み Edge Function 内の service_role のみに限定する。
revoke all on table public.studyai_phrase_knowledge from anon, authenticated;

comment on table public.studyai_phrase_knowledge is
  'Gemini が作成した一般的なフレーズ対応ルール。個人の会話履歴や個人情報は保存しない。';
