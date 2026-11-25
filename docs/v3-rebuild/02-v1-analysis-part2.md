# StudyAI V1 全体再設計 — 後半解析

## 参照基準
前半と同じV1 baseline commit `806950d86d3dd66344361096f179fe84db1a9e6d` を使用。コードの直接コピーは行わず、機能仕様とデータ/通信契約のみを抽出する。

## 1. AIチャットの役割
V1の `ChatAI.jsx` は単純なチャットUIではなく、次の機能を統合している:
- 会話セッションの作成、履歴一覧、セッション切替、メッセージ復元。
- メッセージ内の添付ファイル/画像の準備。
- StudyAIの問題集と学習記録を参照した質問応答。
- ユーザーの指示から教科・章・問題数・難易度・除外条件を抽出。
- 登録済み問題の検索、問題出題、弱点・学習傾向の説明。
- AIによる説明、説明せよ問題の採点。
- 学習嗜好・長期記憶の抽出と個人単位の保存。
- 思考状態、ショートカット、質問カード内での回答・採点。
- 不明語句の報告/解析導線。
- 自己改善機会の検出、採用済みスキルの実行。

V3ではUI、会話制御、学習コンテキスト検索、AIプロバイダー呼び出し、メモリを分離する。チャットコンポーネントに全ロジックを集中させない。

## 2. ローカルAI/知識エンジン
確認したAIモジュール:
- `aiEngine.js`: 日本語の正規化、計算/記述回答の比較、問題数/教科/難易度/意図抽出、会話文脈、フォローアップ、回答生成、応答品質の自己点検。
- `explanationGrader.js`: 必須キーワードと同義語・表記揺れを考慮する説明回答の採点。
- `knowledgeBase.js`: 問題・知識の日本語トークン化、関連度検索、信頼度、知識統計、弱点分析。
- `studyIntelligence.js`: 学習プロフィール、適応型問題順位付け、問題バンク分析、根拠プラン。
- `reasoningEngine.js`: 質問分解、根拠順位付け、回答への根拠添付、回答検証。
- `learningExtractor.js` / `learningService.js`: 会話から学習候補抽出、妥当性検証、保存サービス。
- `autonomousLearning.js` / `autonomousIntelligence.js`: 個人知識の保存・検索、会話履歴からの自律的な学習サイクル。個人情報/機微情報の除外境界を持つ。
- `selfImprovement.js`: 改善候補の検出、観測結果の集約、改善提案の作成。
- `skillRuntime.js`: 採用済みスキルを取得し、条件に合う場合のみ応答へ適用。
- `geminiMentor.js` / `mentorExperiment.js`: AIメンター、反論検証、改善計画、スキル案の生成・評価。
- `codeGeneration.js` / `codeUnderstanding.js` / `developmentReasoning.js`: Babel ASTを使ったコード解析、差分候補生成、依存関係/循環検出、提案検証。
- `successSound.js`: 学習成功時の効果音。

V3では、決定論的ロジックと外部LLMの役割を明確に分ける。採点のような重要処理は、AI失敗時に安全なローカル判定または別プロバイダーへフォールバックできる設計にする。

## 3. AIプロバイダー/Edge Functions
確認したEdge Functions:
- `studyai-gemini-assistant`: 認証済みユーザーの会話応答、問題生成/説明、画像・PDF等の入力、利用量の予約・記録、プロバイダーフォールバック。
- `studyai-gemini-mentor`: メンター回答、既存レッスンへの反論、改善計画など。
- `studyai-skill-builder`: Cloudflare Workers AIを用いたスキル候補生成とテストデータ検証。
- `analyze-unknown-phrase`: 不明語句の解析。
- `report-unknown-phrase`: 認証ユーザーからの不明語句報告を `ai_reports` に保存。

V1のassistant関数では、Geminiを主系にしつつGroq/Cloudflare Workers AIを代替として扱う分岐が存在。各呼び出しはタイムアウト、HTTPエラー、空レスポンス、利用枠予約/確定の状態を管理する。V3ではプロバイダーごとのアダプターと共通タイムアウト/リトライ/フォールバック制御を分離し、失敗時にユーザーへ不完全な成功を返さない。

## 4. 利用量・予算・管理機能
- Gemini利用履歴と機能別/モデル別の利用量を記録する仕組み。
- 利用枠予約、成功/失敗/ブロック状態、入力/出力トークン記録。
- Cloudflare Neuronsの実使用量・推定予約・日次予算・一時停止状態。
- プロバイダー別の接続テスト、フォールバックテスト。
- ホスト向け利用状況ダッシュボード。
- AI報告一覧、改善観測・提案・コード案の確認。
- Capability Development Centerでメンター提案・反論・改善計画・スキル候補を確認/採用。

## 5. AI問題生成
- 教科・章・生成数を指定。
- PDF/画像/テキストファイルの読み取り。
- ファイル読み込みのタイムアウトとサイズ制限。
- 生成結果の正規化（教科、章、難易度、形式、答え、選択肢等）。
- 生成した問題を確認し、必要なものだけ選択して登録。
- 登録完了後、通常問題一覧へ移動。

## 6. Python Lab
- ホストアカウント限定。
- iframe内のPython実行環境と親子メッセージ通信。
- 実行リクエストIDを使って応答を照合し、タイムアウトを設定。
- 情報科のテンプレ確認問題をPythonで採点する機能。
- 問題生成支援（画像/テキスト系のモード）。
- V3ではiframeのorigin/source検証、メッセージスキーマ検証、実行時間上限を必須にする。

## 7. テンプレデータ拡張仕様
`templateQuestionData.js` の主なexport:
- `templateQuestions`
- `informationPythonChecks`
- `difficultyById`
- `normalizeQuestionImages`
- `questionsWithDifficulty`
- `getQuestionById`
- `getQuestionsByCategory`
- `getQuestionsWithImages`
- `getQuestionsByChapter`
- `getQuestionsByDifficulty`
- `questionStatistics`
- `difficultyStatistics`

問題データには `imageUrl`, `imageCaption`, `correctOrder`, `unit`, `keywordAliases`, `images` 等も存在。V3では問題形式ごとのスキーマに含め、画像/並べ替え/別名キーワードを失わないようにする。
歴史テンプレは事実データから選択式/説明問題を組み立てる生成ロジックを含む。

## 8. Supabaseスキーマ/マイグレーション領域
V1のマイグレーション群から少なくとも次の機能領域を確認:
- AI報告
- 学習記録の問題スナップショット
- AI改善観測/提案/コードドラフト
- ホストによる集計観測の読み取り
- StudyAIの語句知識、メンターレッスン
- Gemini API利用量管理
- Cloudflare Workers AIフォールバック記録
- Cloudflare Neuronsの日次予算、停止状態、動的予算、service-role認証修正

V3は既存DBを前提にデータ互換層を作り、既存データを壊すDROP/rename等を行わない。DB変更が必要な場合は追加マイグレーションとし、RLS/権限を明示的に検証する。

## 9. PWA・画面レイアウト
- Vite + React + VitePWA。
- `autoUpdate` 登録。
- standalone表示、縦向き指定、アイコン複数サイズ、テーマ色/背景色。
- 起動時にズーム操作制御を設定。
- iOSではScreen Orientation API等が未対応の場合があるため、Web APIを前提にせず、CSS safe-areaを一元管理する。
- V3ではviewport-fit=cover、safe-area inset、固定ナビゲーション、スクロール領域をシェルで責務分離。各画面でsafe-areaを二重加算しない。
- キーボード表示時のチャットレイアウトはVisualViewport対応を含め、PWA/実機で検証する。

## 10. V3全体アーキテクチャ案
- `app/`: 起動、認証ゲート、ルーティング、アプリシェル
- `domain/questions/`: 問題型、検証、正規化、テンプレ変換
- `domain/study/`: セッション、採点、弱点順位、進捗計算
- `data/supabase/`: Auth、問題、進捗、履歴、設定のリポジトリ
- `features/`: ホーム、問題管理、学習、弱点、テンプレ、AIチャット、生成、管理
- `ai/core/`: 意図解析、知識検索、採点、推論
- `ai/providers/`: Gemini/Groq/Cloudflare adapter、timeout、retry、fallback
- `ai/memory/`: 個人メモリ抽出/保存/検索
- `security/`: host capability、RLS契約、添付ファイル検証、iframe message validation
- `styles/`: tokens、shell、component styles。グローバルCSSの責務を限定。

## 11. 解析後の実装順
1. ドメイン型と互換レイヤー（問題/進捗/学習記録）
2. 認証・アプリシェル・safe-area・ナビゲーション
3. ホーム/問題登録/一括登録/一覧/テンプレ
4. 学習/弱点/進捗/復元
5. AIコアとチャット/記憶
6. Edge Functionsと利用量/フォールバック
7. 生成/管理/メンター/Python Lab
8. V1機能チェックリストによる画面・処理・データ保存の回帰テスト


## 12. CSS/レイアウトの実査で判明した重要事項
- `App.css` は約7,386行、約222KBで、アプリ全体の画面だけでなく、ナビゲーション、AIチャット、ホスト管理、safe-area、キーボード対応の規則が同居している。
- `ChatAI.css` も約2,221行、約72KBで、チャット専用UIに加え、固定配置・safe-area・画面高・入力領域の上書きがある。
- `App.css` 内には `100vh` / `100dvh`、`position: fixed !important`、複数の `env(safe-area-inset-*)`、ナビゲーション位置の上書きが繰り返し登場する。
- ナビゲーションのbottom位置について、safe-areaを足す規則、0pxに戻す規則、負の値を含む規則など、後続の上書きが複数存在する。
- AIチャット側にも `.chat-page` / `.chat-messages` / 入力欄に対する後続上書きがあり、アプリ全体の固定レイアウトと二重に制御されている。
- したがってV3でV1の巨大CSSを引き継ぐことはしない。レイアウトは `AppShell` とスクロール領域、固定ナビゲーションの3つの責務に分ける。各画面CSSは画面ルート配下にスコープし、グローバルCSSから個別画面の位置を変更しない。
- `index.css` と `App.css` のroot/body/#root/app指定も含めて、グローバル寸法の所有者を一つにする。

## 13. DBセキュリティ/運用上の確認
- 問題/学習進捗/個人知識/メンター情報はユーザーID境界を持つ。
- AI改善観測は会話本文を保存しない診断シグナルであり、ホストは集約観測のみを読めるポリシー。
- 改善提案とコードドラフトは別テーブルで、ドラフト保存自体はソースコードを適用しない。
- 共有フレーズ知識は個人会話を保存しない一般ルールに限定し、service_role専用。
- Cloudflare Neurons予算関数はservice_role専用RPCとし、日次予算・予約・未確定使用量を考慮する。V3でもクライアント側で秘密鍵や予算権限を扱わない。
- 14件のSQL migrationを確認対象とし、V3の実装時には既存DB状態を前提に追加変更の必要性を判断する。既存のユーザーデータを初期化する移行は行わない。
