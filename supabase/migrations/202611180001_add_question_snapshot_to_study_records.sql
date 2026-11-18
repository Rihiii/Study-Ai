-- StudyAI: 学習記録に回答時点の問題データを保存する
-- Supabase SQL Editor で実行してください。
alter table public.study_records
add column if not exists question_snapshot jsonb;

comment on column public.study_records.question_snapshot is
'回答時点の問題データ。問題の編集・削除後も学習分析で元の問題内容を参照するために使用。';
