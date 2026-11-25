# StudyAI V1 — 全ファイルインベントリ

対象: V1後続安定スナップショット 75d8d3ee4edab1f8e0c96d1e52a750b9796968c7
対象ブランチ: restore/known-good-layout-minus-physics-2026-11-25
総数: 98ファイル（Git treeで確認）

この一覧は新実装の参照対象を漏らさないための台帳。旧コードのコピー元リストではない。新実装では各ファイルの責務・ユーザー向け挙動・データ契約だけを理解し、別構造で作り直す。

## 1. ルート設定・CI（10）

| ファイル | 役割・解析ポイント |
|---|---|
| .gitignore | ローカル生成物・環境変数・IDEファイルの除外 |
| README.md | 旧README。機能仕様は不完全なため実装を優先 |
| eslint.config.js | JavaScript/JSX lint設定 |
| index.html | 日本語、PWA viewport-fit、Apple standalone、status bar、theme-color |
| package.json | React 19、Vite 8、Supabase JS、Babel AST依存、PWA |
| package-lock.json | 依存関係固定。新規実装時に必要パッケージを再評価 |
| vite.config.js | PWA manifest、autoUpdate、portrait、icons |
| .github/workflows/build-check.yml | main push/PRのnpm ciとbuild |
| .github/workflows/generate-pwa-icons.yml | SVGからiOS/PWAアイコンを生成しコミット |
| scripts/generate-pwa-icons.py | CairoSVGで180/192/512px PNG生成 |

## 2. public画像・アイコン（15）

| ファイル | 役割・解析ポイント |
|---|---|
| public/apple-touch-icon.png | iOSホーム画面アイコン |
| public/favicon.svg | ブラウザ用アイコン候補。index.htmlの参照先と照合 |
| public/icons.svg | SVGアイコン素材 |
| public/studyai-logo.svg | StudyAIロゴ。PWAアイコン生成元 |
| public/pwa-192x192.png | PWA標準アイコン |
| public/pwa-512x512.png | PWA高解像度・maskableアイコン |
| public/images/immune/antibody-graph.png | 抗体関連の学習図 |
| public/images/immune/antibody-structure.png | 抗体構造図 |
| public/images/immune/antigen-antibody.png | 抗原抗体反応図 |
| public/images/immune/blood-types.png | ABO血液型図 |
| public/images/immune/cellular-immunity.png | 細胞性免疫図 |
| public/images/immune/dendritic-cell.png | 樹状細胞図 |
| public/images/immune/immune-memory.png | 免疫記憶図 |
| public/images/immune/innate-acquired-immunity.png | 自然免疫・獲得免疫図 |
| public/images/immune/rh-blood-type.png | Rh式血液型図 |
| public/images/immune/vaccine.png | ワクチン関連図 |

画像ファイルはファイル名・用途候補・サイズを台帳化した。画質、文字の可読性、表示比率、実際の問題との対応は画面検証時に確認する。

## 3. 画面・スタイル（22）

| ファイル | 役割・解析ポイント |
|---|---|
| src/main.jsx | React起動、縦向き要求、ズーム抑止、install route |
| src/index.css | document/root全体の初期化・テーマ基礎。画面固有指定を混ぜない |
| src/App.jsx | 認証後のアプリ状態、画面切替、Supabaseデータ取得、進捗・ナビ・ホーム |
| src/App.css | アプリ全体・ホーム・ナビ・テーマ。重複ルールと!important衝突が多い |
| src/Auth.jsx | Supabase Authのログイン |
| src/Auth.css | 認証画面 |
| src/QuestionRegister.jsx | 問題の単独登録 |
| src/QuestionRegister.css | 単独登録画面 |
| src/BulkQuestionRegister.jsx | 複数問題の一括作成・登録 |
| src/BulkQuestionRegister.css | 一括登録画面 |
| src/QuestionList.jsx | 問題一覧・検索・編集・削除・復習チェック |
| src/QuestionList.css | 一覧・編集UI |
| src/WeakQuestions.jsx | 苦手問題一覧 |
| src/WeakQuestions.css | 苦手一覧UI |
| src/StudyMode.jsx | 出題設定、セッション、採点、途中再開、結果 |
| src/StudyMode.css | 暗記モードUI・結果 |
| src/TemplateQuestions.jsx | テンプレ問題の絞り込み・詳細・個別/一括追加 |
| src/AIQuestionGenerator.jsx | ファイル入力・AI問題生成・保存 |
| src/AIQuestionGenerator.css | AI生成画面 |
| src/ChatAI.jsx | AI会話・履歴・メモリ・学習連携・添付・@ショートカット |
| src/ChatAI.css | AIチャットUI・ダークテーマ・オーロラ |
| src/ChatAI.layout.css | チャット専用レイアウト追加CSS。読み込み経路と実際の適用を要確認 |
| src/InstallPage.jsx | PWAインストール案内 |
| src/PythonLab.jsx | sandbox iframe + PyodideのPython実行 |
| src/PythonLab.css | Python Lab UI |

注: 上記の画面・CSSは参照仕様の対象。旧CSSを新アプリにimportしない。特にApp.css/ChatAI.cssはグローバル・重複指定が多く、画面分離の再設計が必要。

## 4. AIロジック（17）

| ファイル | 役割 |
|---|---|
| src/ai/aiEngine.js | 日本語要求解析、意図、会話、記述・計算判定、ローカル応答 |
| src/ai/knowledgeBase.js | 問題知識ベース、検索、信頼度、苦手分析 |
| src/ai/studyIntelligence.js | 学習プロフィール、適応型出題、学習レポート、根拠計画 |
| src/ai/reasoningEngine.js | 推論計画、根拠順位付け、回答検証 |
| src/ai/explanationGrader.js | 説明問題のローカル採点 |
| src/ai/autonomousIntelligence.js | 自律的な学習知識抽出・履歴処理 |
| src/ai/autonomousLearning.js | 個人/共有知識の保存・検索 |
| src/ai/learningExtractor.js | 会話から学習候補を抽出・検証 |
| src/ai/learningService.js | 学習候補の保存サービス |
| src/ai/selfImprovement.js | 改善機会・優先度・提案の生成 |
| src/ai/codeGeneration.js | JavaScript AST解析、生成、安全な編集、検証 |
| src/ai/codeUnderstanding.js | ソースファイル・プロジェクト解析 |
| src/ai/developmentReasoning.js | 開発上の改善推論・検証 |
| src/ai/geminiMentor.js | メンター、反論、改善計画、スキル管理API |
| src/ai/mentorExperiment.js | 意図判定ベンチマーク |
| src/ai/skillRuntime.js | 採用済みスキルの取得・実行 |
| src/ai/successSound.js | 正解時の効果音 |

## 5. UI共通部品・画像素材（7）

| ファイル | 役割 |
|---|---|
| src/components/MathText.jsx | 数式・LaTeX・通常文の表示 |
| src/components/StudyIcon.jsx | アプリ内アイコン |
| src/components/CapabilityDevelopmentCenter.jsx | ホスト向け能力開発・メンター・スキルUI |
| src/components/GeminiUsagePage.jsx | AIプロバイダー利用量・接続テスト |
| src/assets/hero.png | 旧アプリ内ビジュアル素材。使用箇所を確認 |
| src/assets/react.svg | Vite/React初期テンプレート由来の可能性。使用箇所を確認 |
| src/assets/vite.svg | Vite初期テンプレート由来の可能性。使用箇所を確認 |

## 6. 問題データ（2）

| ファイル | 役割 |
|---|---|
| src/templateQuestionData.js | 生物200・地理68・物理42・情報148のテンプレ、Python練習データ、難易度情報 |
| src/historyTemplateQuestions.js | 歴史327問を基礎事実・選択・説明・メモ形式から生成 |

テンプレ合計785問。実装時は実行時件数・ID重複・カテゴリー・形式・難易度の自動テストを作る。

## 7. Supabase接続・Edge Functions（7）

| ファイル | 役割・注意点 |
|---|---|
| src/supabase.js | フロントエンドが使うSupabase client |
| supabase.js | ルート階層の重複client定義。利用状況を確認 |
| supabase/functions/studyai-gemini-assistant/index.ts | AIチャット・出題・採点・利用量管理。稼働中v64とGitHub版は差異あり |
| supabase/functions/studyai-gemini-mentor/index.ts | メンター処理 |
| supabase/functions/studyai-skill-builder/index.ts | スキル生成 |
| supabase/functions/analyze-unknown-phrase/index.ts | 未知語・不明点の分析 |
| supabase/functions/report-unknown-phrase/index.ts | 不明点の報告保存 |

新フロントエンドは現行稼働中Edge Functionの契約に接続する。旧Edge Functionファイルをそのままデプロイしない。

## 8. Supabase migrations（14）

| ファイル | 役割 |
|---|---|
| supabase/migrations/20261118000000_create_ai_reports.sql | AIレポート |
| supabase/migrations/202611180001_add_question_snapshot_to_study_records.sql | 学習記録の問題スナップショット |
| supabase/migrations/202611180002_create_ai_improvement_observations.sql | 改善観測 |
| supabase/migrations/202611180003_create_ai_improvement_proposals.sql | 改善提案 |
| supabase/migrations/202611180004_create_ai_improvement_code_drafts.sql | コード草案 |
| supabase/migrations/202611180005_allow_host_read_aggregated_ai_observations.sql | ホスト向け観測読み取り |
| supabase/migrations/20261119000000_create_studyai_phrase_knowledge.sql | フレーズ知識 |
| supabase/migrations/202611190001_create_studyai_mentor_lessons.sql | メンター学習 |
| supabase/migrations/202611190002_create_gemini_api_usage_manager.sql | API利用量管理 |
| supabase/migrations/20261121000000_add_cloudflare_workers_ai_fallback.sql | Cloudflare AIフォールバック |
| supabase/migrations/202611220001_cloudflare_neuron_daily_budget.sql | Cloudflare neuron日次予算 |
| supabase/migrations/202611220002_cloudflare_neuron_pause_state.sql | neuron一時停止状態 |
| supabase/migrations/202611220003_dynamic_cloudflare_neuron_evolution_budget.sql | neuron予算の動的管理 |
| supabase/migrations/202611220004_fix_neuron_budget_service_role_auth.sql | service role認証修正 |

## 9. 解析上の注意・未完了

- Git treeで98ファイルの存在を確認した。
- 画面・AI・データ・Edge Function・migration・設定の責務を分類し、主要処理を追跡した。
- public画像10点はファイル名・容量・用途候補まで確認。画面上での表示品質と問題データとの対応は未検証。
- CSSの全セレクターは集計済みだが、すべての画面状態の実機スクリーンショット比較は未完了。
- ChatAI.layout.css、ルートsupabase.js、初期テンプレート由来と思われる画像の実使用有無はビルド依存関係で最終確認する。
- Supabaseのlive schemaは読み取りのみ。テーブル・データ・RLSは変更していない。
