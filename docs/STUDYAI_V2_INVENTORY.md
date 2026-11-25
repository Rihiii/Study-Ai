# StudyAI V2: 現行実装・稼働環境インベントリ

調査日: 2026-11-25  
対象リポジトリ: `Rihiii/Study-Ai`  
再構築ブランチ: `rebuild/studyai-v2-feature-parity`  
本番ブランチ: `main`（この調査・再構築作業では変更しない）

## 1. 現行リポジトリの全体像

現行ツリーは98ファイル。主な構成は次のとおり。

- React 19 / Vite 8 / JavaScript
- Supabase JS 2.119 系、Supabase Auth、Postgres、Edge Functions
- Vite PWA（standalone、portrait、viewport-fit=cover）
- Cloudflare Pages向けの静的ビルド
- React画面、AIロジック、テンプレート問題データ、Edge Functions、SQL migrations、PWA画像・アイコン

### 画面・機能コード

| ファイル | 現行の役割 |
|---|---|
| `src/App.jsx` | 認証後の状態管理、データ読み込み・保存、ページ切替、ホーム、マイページ、ホスト用管理・自己改善画面 |
| `src/ChatAI.jsx` | チャット履歴、セッション、長期記憶、質問ルーティング、AI回答、学習問題カード、添付ファイル、思考ステータス |
| `src/StudyMode.jsx` | 出題設定、通常・苦手問題の出題、選択・記述・複数選択・並べ替え、採点、履歴、結果表示 |
| `src/QuestionRegister.jsx` | 手動登録 |
| `src/BulkQuestionRegister.jsx` | 複数問題の一括登録・編集 |
| `src/QuestionList.jsx` | 問題一覧、絞り込み、編集、削除、複数選択 |
| `src/WeakQuestions.jsx` | 苦手問題一覧 |
| `src/TemplateQuestions.jsx` | テンプレート問題の検索・追加 |
| `src/AIQuestionGenerator.jsx` | 画像・PDF等の資料から問題を生成 |
| `src/PythonLab.jsx` | 情報分野向けPython検証機能 |
| `src/components/GeminiUsagePage.jsx` | ホスト用API利用量・履歴・プロバイダ確認 |
| `src/components/CapabilityDevelopmentCenter.jsx` | AIメンター、スキル提案、検証・採用 |
| `src/components/MathText.jsx` | 数式を含むテキスト表示 |
| `src/components/StudyIcon.jsx` | アプリ内SVGアイコン |

### AI・知能ロジック

- `aiEngine.js`: 日本語要求解析、意図判定、記述・計算のローカル判定
- `knowledgeBase.js`: 問題・知識検索、弱点分析
- `studyIntelligence.js`: 学習傾向、適応的な出題、根拠計画
- `reasoningEngine.js`: 推論計画、証拠の順位付け、回答検証
- `autonomousIntelligence.js` / `autonomousLearning.js`: 会話からの個人知識学習
- `learningExtractor.js` / `learningService.js`: 学習候補の抽出・保存
- `explanationGrader.js`: 説明問題のローカル採点
- `selfImprovement.js`: 改善候補の検出・評価
- `codeGeneration.js` / `codeUnderstanding.js` / `developmentReasoning.js`: コード解析・候補生成・開発推論
- `geminiMentor.js` / `skillRuntime.js` / `mentorExperiment.js`: AIメンター、スキル提案、承認済みスキルの実行

### 大きなファイル

- `src/App.jsx`: 約3,200行（V2 shell切り出し前の基準）
- `src/App.css`: 約7,400行
- `src/ChatAI.jsx`: 約5,300行
- `src/ChatAI.css`: 約2,200行
- `src/templateQuestionData.js`: 約6,500行
- `supabase/functions/studyai-gemini-assistant/index.ts`: 約1,770行（GitHub上の版）

テンプレート問題データと既存の問題ID・カテゴリ・章・難易度・画像参照は、単なる表示データではなく既存機能の一部として保持する。

## 2. 現行の画面・動線

- 認証: Supabaseセッション復元、ログイン状態監視、ログアウト
- ホーム: 今日の目標、今日の学習統計、各機能へのメニュー
- 問題管理: 手動登録、一括登録、一覧、編集、削除、復習チェック
- 学習: 通常出題、苦手優先・苦手限定、選択・複数選択・記述・説明・順序問題、回答記録、途中離脱通知、結果
- テンプレート: 科目・分野別の既存データを追加
- AI: 会話履歴、チャットセッション、長期記憶、@/ショートカット関連UI、思考状態、画像/PDF/TXT/MD/CSV添付、問題生成、学習状況分析、苦手分析、今解いた問題の説明
- ホスト専用: AI報告、改善候補・改善案、コード候補、コード理解、開発推論、API利用状況、Python Lab、AI能力開発センター
- 表示: ライト/ダーク、ホストアカウント用テーマ、PWA standalone、縦向き設定

ページIDは少なくとも `home`, `list`, `study`, `weak`, `weakStudy`, `mypage`, `templates`, `pythonLab`, `aiGenerate`, `ai`, `aiReports`, `selfImprovement`, `geminiUsage`, `register`, `bulk` を含む。V2でページ名や権限を変える場合は明示的な互換マッピングを用意する。

## 3. iPhone/PWAレイアウト調査

### 確認できた構造上の衝突

1. `src/index.css` はViteスターター由来の `#root { width:1126px; text-align:center; border-inline; display:flex; min-height:100svh }` を残していた。App.css側は幅や高さの一部しか上書きせず、中央揃え・枠線・flexコンテナなどが残る構造だった。
2. `src/App.css` は7,000行超で、`.bottom-nav` のposition/transform/width/bottom等を異なる時点の多数のルールで再指定していた。全画面のナビゲーション配置が一つの定義に閉じていない。
3. `src/ChatAI.css` は `:has(.chat-page)` で `html`, `body`, `#root` の高さ・overflow・背景を直接変更し、さらにチャット本体を `position:fixed; inset:0; height:100vh/100dvh; min-height:100svh` にしていた。
4. その一方で、App側にも `.app.ai-page` の独自viewportレイアウトがあり、チャット本体・アプリ枠・root・bodyがそれぞれviewportを所有しようとしていた。
5. ChatAIの自動スクロール自体はメッセージコンテナ内の `scrollTo` を使用している。ページ全体への `scrollIntoView` を避けている点は保持する。

### V2で採用する原則

- viewport寸法を決める所有者はAppShell一つにする。
- iOSでは `visualViewport.height` と `visualViewport.offsetTop` の実測値を使い、固定の補正ピクセルを足さない。
- チャット画面はAppShell内の絶対配置とし、`html/body/#root` を画面ごとに固定しない。
- 下部ナビゲーションは専用コンポーネント・専用クラスで一元管理する。
- 各画面のCSSは画面ルート配下に限定し、他画面の `transform`, `position`, `overflow` を変更しない。

## 4. 実Supabaseプロジェクトの読み取り専用調査

実プロジェクトのPostgresカタログ、テーブル定義、RPC、Edge Function一覧を読み取り専用で確認した。V2作業でDBを書き換えていない。

### 公開スキーマの既存テーブル（20）

- `questions`
- `question_progress`
- `study_records`
- `study_settings`
- `chat_messages`
- `chat_memories`
- `personal_knowledge`
- `shared_knowledge`
- `ai_reports`
- `ai_improvement_observations`
- `ai_improvement_proposals`
- `ai_improvement_code_drafts`
- `studyai_phrase_knowledge`
- `studyai_mentor_lessons`
- `studyai_skill_proposals`
- `studyai_skill_registry`
- `gemini_api_usage_events`
- `gemini_api_usage_limits`
- `cloudflare_ai_neuron_usage`
- `cloudflare_ai_neuron_budget_reservations`

調査時点で上記20テーブルはいずれもRLS有効。既存の列型、主キー、外部キー、ポリシー、RPC引数・戻り値を互換契約として扱う。V2のためにテーブルを再作成したり、ユーザーデータを移し替えたりしない。

### 既存のpublic RPC（14）

- `adopt_studyai_skill_proposal`
- `complete_gemini_api_request`
- `create_studyai_skill_proposal`
- `get_cloudflare_neuron_usage_summary`
- `get_gemini_usage_history`
- `get_gemini_usage_summary`
- `host_adopt_studyai_skill`
- `list_active_studyai_skills`
- `next_studyai_explanation_provider`
- `reserve_gemini_api_request`
- `reserve_studyai_evolution_neurons`
- `set_studyai_skill_version_active`
- `settle_studyai_evolution_neurons`
- `test_studyai_skill_proposal`

関数の引数・戻り値・実行権限はフロントエンドの内部実装と切り離して維持する。特に `SECURITY DEFINER` 関数の権限をフロント側から変更しない。

### Migration履歴の差

- GitHubリポジトリ内のmigrationファイル数と、実DBのmigration履歴は一致しない。
- 実DB側にはリポジトリのファイル一覧にない適用履歴が複数ある。
- したがって、V2移行のために既存migrationを一括再実行しない。DB変更は今回のUI/アプリ再構築の対象外とする。

## 5. Supabase Edge Functionsの稼働版確認

実プロジェクトで以下の5関数がACTIVE、`verify_jwt=true` であることを確認した。

| Function | 稼働版 |
|---|---:|
| `studyai-gemini-assistant` | 64 |
| `studyai-gemini-mentor` | 18 |
| `studyai-skill-builder` | 6 |
| `analyze-unknown-phrase` | 7 |
| `report-unknown-phrase` | 8 |

### GitHubソースと稼働版の差

- `studyai-gemini-mentor`: 完全一致
- `studyai-skill-builder`: 完全一致
- `analyze-unknown-phrase`: 完全一致
- `report-unknown-phrase`: 先頭の改行1文字のみ異なる（機能差なし）
- `studyai-gemini-assistant`: **稼働版v64とGitHub V2ブランチのindex.tsが89,747文字で完全一致**することを再取得・文字単位比較で確認。

当初の13か所の差分には、学習中の問題と直前に解いた問題の説明対象を選ぶ専用ルーティング、説明採点プロバイダの切替管理、プロバイダfallback条件、説明採点プロンプトとレスポンス項目が含まれていた。稼働版v64を基準にV2ブランチへ同期済み。ChatAIから専用ルーターを呼び、現在の問題と直前に解いた問題を別々に渡すように接続した。利用上限を返した場合にローカルfallbackで制限を迂回しないよう保護した。Edge Functionはデプロイしていない。

## 6. V2実装開始時点

- [x] 再構築ブランチをmainの基準コミットから分離
- [x] リポジトリの98ファイルのツリーを確認
- [x] 画面、AI、データ、CSS、Edge Function、migrationを読み取り調査
- [x] 実Supabaseのテーブル・RPC・RLS・migration・Edge Functionを読み取り調査
- [x] V2のViewport/AppShellとBottomNavigationの初期切り出し
- [x] Viteスターター由来のグローバルCSSをV2ベースCSSへ置き換え
- [x] App.jsxの学習・問題・ホスト管理DBアクセスをRepositoryへ移動
- [x] ChatAI / StudyModeのチャット・学習記録アクセスをRepositoryへ移動
- [x] 個人知識・共有知識・AIメンター・スキル・API利用量のアクセスをRepositoryへ移動
- [x] Supabase Repositoryの契約テストを追加し、CIにtest/lint/buildを登録
- [x] 主要画面（Auth / Home / 問題登録・一括登録・一覧 / StudyMode / 苦手 / テンプレ / AI問題生成 / ChatAI / Python Lab / Gemini使用量 / 自己改善）をV2 featureへ移動し、AppRoutesとAppの参照をV2へ切替。共通アイコン・数式表示・能力開発センターは共有コンポーネントとして維持
- [ ] データアクセス層の分割と型契約適用（Repositoryは導入済み。全画面の完全移行とDB型の適用は未完了）
- [x] クライアント側AI Edge Function Gatewayを追加し、全呼び出し箇所をGateway経由に統一
- [x] 稼働版 studyai-gemini-assistant v64をGitHubソースへ同期し、文字単位一致を確認。現在/直前の学習問題ルーティングをフロントから接続し、provider/quotaルート契約テストを追加（Edge Functionは未デプロイ）
- [ ] 学習セッション・チャット・管理機能の回帰テスト
- [x] 既存ベースラインのGitHub Actionsで `npm test` 31/31、V2 ESLint、Vite production build成功（commit `78a9e7d9e78e0ccd2684247f34469559569607e3`、今回の追加変更より前）。PWA precache 9 entriesを確認。今回の追加変更後のCI再実行結果は未確認
- [ ] iPhone PWA実機で全画面・キーボード・safe-area検証
- [ ] 機能同等性を確認してから本番切替

**2026-11-25の追加作業:**
**主要画面のV2配置（2026-11-25）:**
- [x] Auth、QuestionRegister、QuestionList、BulkQuestionRegister、WeakQuestions、TemplateQuestions、AIQuestionGenerator、PythonLab、GeminiUsagePageをV2 featureディレクトリへ移動。
- [x] ChatAI / StudyModeもV2 featureディレクトリへ移動し、AppRoutesからV2側を参照。
- [x] 認証確認中・ログイン・問題読み込み中の画面もAppShell内へ移し、下部ナビなしの共通viewport shellで表示。
- [x] CapabilityDevelopmentCenterをV2 admin feature配下へ移動し、SelfImprovementPageから参照。
- [x] V2画面のファイル配置とAppRoutes importを確認するルート契約テストを追加。
- [ ] 画面本体の責務分割、旧CSSの完全スコープ化、操作・データの回帰テストは未完了。
- [x] ChatAI.cssから html/body/#root:has(.chat-page) のグローバルレイアウト制御を削除。AI画面のシステム表示状態はAppShellがクラスを管理。
- [x] StudyMode / QuestionList / QuestionRegister / BulkQuestionRegisterの画面高を個別の100vhからAppShell共通の画面高変数へ移管。
- [x] 学習問題数の選択肢を300問まで拡張し、設定値を独立モジュール化。
- [x] StudyModeの結果グラフ・結果リスト表示と結果集計ロジックを分離。
- [x] 結果集計、300問設定、AI Gateway、viewport測定の単体テストを追加。
- [x] 追加した未使用Shell/重複CI workflowを削除し、既存AppShell/既存CIに統合。
- [x] AI GatewayのNodeテスト時にSupabaseのimport.meta.envを評価しないよう、factoryとブラウザ用clientを分離。
- [x] 学習結果DonutChartの累積計算をimmutableなreduceへ変更。
- [x] BottomNavigationのeffect内同期setStateを削除し、AppShellでページキーを付けて画面遷移時の状態をリセット。

**重要:** 再構築は未完了。最新確認コミット `23c82f1630417f33ddd3b760d248ee050da4fdc5` では、GitHub Actionsの75テスト・ESLint・Vite production buildがすべて成功。iPhone実機でのPWA表示・キーボード・safe-area検証、AI Edge Function稼働版との回帰テスト、データ型の全適用、全機能の実操作パリティ検証は未完了。Production/mainとSupabaseデータは変更していない。

## 7. Latest V2 verification update (2026-11-25)

- GitHub Actions run `45559503245`, commit `76cb3ae1bcfb301a7d3fe182772fb0678406a3ce`: 83/83 Node tests passed, full `eslint src/v2 src/ai tests` passed, and Vite production build/PWA generation passed.
- The Supabase type generator for the active StudyAI project was run read-only. Its generated schema matches `src/types/database.types.ts` after the two repository header comments. The typed `SupabaseClient<Database>` is attached in `src/supabase.js`.
- React lazy routes split screen code into separate chunks. Initial JS entry: 481.01 kB (138.82 kB gzip); ChatAI: 120.62 kB (39.76 kB gzip); self-improvement admin: 785.64 kB (193.30 kB gzip), loaded only when its host route is opened. PWA precache currently contains 37 entries (~2.12 MB), so lazy loading reduces initial JS evaluation/download but does not reduce total offline-install precache size.
- Additional regressions now cover cloud ID removal on question edits, weak-only incomplete-session navigation, lazy route fallback sizing, and legacy CSS geometry override protection.
- Remaining verification is not automated by CI: physical iPhone PWA safe-area/keyboard/navigation behavior, real Supabase account-level CRUD and history flows, and live AI provider/fallback behavior. No production deployment or database mutation was performed.
### Viewport ownership follow-up (2026-11-25)

- [x] Removed `100dvh` min-height ownership from the V2 base stylesheet's `html`, `body`, and `#root`; the V2 AppShell is now the only global viewport-height owner.
- [x] Removed the standalone `100vh` min-height from the authentication screen; authentication/loading routes use the AppShell's no-navigation viewport container.
- [x] Added regression coverage proving base CSS and Auth.css do not compete with AppShell viewport height.
- [x] GitHub Actions run `45559663690` on commit `dcf688c0` passed **84/84 tests**, full V2+AI ESLint, Vite production build, and PWA generation.
- [ ] Physical iPhone testing is still required; removing competing CSS viewport owners is source-level verification, not proof of real-device keyboard/safe-area behavior.