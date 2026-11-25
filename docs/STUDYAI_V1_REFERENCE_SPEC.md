# StudyAI V3 — V1参照仕様・再構築設計書

## 0. この文書の目的

この文書は、旧StudyAI V1の機能・画面・操作・データ契約・AI処理を理解し、新しいStudyAIをゼロから設計するための仕様書である。

**V1/V2のプログラム、JSX、CSS、部品、処理コードはコピー・流用しない。** 参照するのは、ユーザーから見える仕様、デザインの意図、業務ルール、データ形式、バックエンドとの契約である。新しい実装は独立した設計・命名・コンポーネント・スタイルで作る。

本書は実装中も更新する。未検証の内容は「要確認」として残し、推測で完成扱いにしない。

## 1. 参照するV1の版

### 1.1 V1の本体

- V1本体の基準コミット: 806950d86d3dd66344361096f179fe84db1a9e6d
- V2をmainへマージしたコミット: 042209507ef106ea15dc54798890186b5f48dcfc
- 806950dは042209の第1親であり、V2マージ直前のmainの状態を示す。

### 1.2 V1の後続追加・安定版

V1本体だけでは後から追加された機能が欠けるため、次のV1系スナップショットも照合対象とする。

- 参照ブランチ: restore/known-good-layout-minus-physics-2026-11-25
- 参照コミット: 75d8d3ee4edab1f8e0c96d1e52a750b9796968c7
- この版には300問出題、途中再開、AIチャットの履歴・学習機能など、後続の改善が含まれる。
- ホスト専用の追加物理問題を除いた状態を基準にする。

V1本体の基準と後続V1改善版の差分を混同しない。特に300問出題は後続追加機能として必ず維持する。

### 1.3 作業ブランチ

- 新規作業ブランチ: studyai-v3-v1-reference-rebuild
- mainはこの再構築が機能・データ・レイアウトの検証を終えるまで変更しない。
- 本ブランチは現行mainから作成した。V1のコードをブランチへコピーしていない。

## 2. リポジトリ全体の棚卸し

後続V1スナップショットは98ファイル。内訳は以下。

- React画面・UI: 認証、ホーム、問題登録、一括登録、問題一覧、苦手問題、暗記学習、テンプレ問題、AI問題生成、AIチャット、Python Lab、インストール案内
- AIロジック: 17モジュール。意図判定、会話文脈、知識検索、学習分析、適応型出題、推論、説明採点、自己改善、コード解析・生成、メンター、スキル実行など
- UI部品: 数式表示、アイコン、能力開発センター、AI利用量管理
- 問題データ: templateQuestionData.js、historyTemplateQuestions.js
- Supabase Edge Functions: 5本
- Supabase migrations: 14本
- PWA/ビルド/CI設定、アイコン、画像素材

旧READMEは基本機能しか記載しておらず、実装内容の完全な仕様書としては使えない。実装・データ・Edge Function・DBを合わせて仕様を確定する。

## 3. 画面とナビゲーション仕様

### 3.1 メインナビゲーション

V1の下部ナビゲーションは5項目。

1. ホーム
2. 問題
3. 暗記
4. 苦手
5. AIチャット

MyPageはホームから開く。テンプレ問題、Python Lab、AI問題生成、ホスト管理画面もホームの機能メニューから開く。

### 3.2 ホームから開く機能

- 問題を手動登録
- 問題をまとめて登録
- 暗記モード
- 問題一覧
- 苦手問題
- テンプレ問題
- Python Lab
- AI問題生成
- AIチャット
- ホスト専用: AIレポート、自己改善、AI利用量管理、能力開発センター

### 3.3 アカウント・テーマ

- ログイン必須。Supabase Authを使用。
- 通常ユーザーは緑を基調としたテーマ。
- ホストアカウントは紫系の管理テーマ。
- AIチャットは暗色の専用画面。
- ユーザーのテーマ設定はアカウント単位で保存する。
- 日々の学習目標はMyPageから変更でき、既定値は20問。

### 3.4 デザイン参照値

- モバイル優先、縦向きPWA。
- 旧版は幅480pxを中心とするスマホ向けレイアウト。
- 緑、深緑、白・淡いグリーンの面、丸みのあるカード、控えめな影、明確な情報階層。
- ホストは紫系、AIチャットはダーク系。
- ボトムナビはiOSアプリに近い固定感と選択状態を持つ。
- 既存の見た目・色・配置・アニメーション・操作感をデザイン資料として再現する。ただし旧CSSは再利用しない。

## 4. 問題データ仕様

### 4.1 問題の主な項目

問題はSupabaseのquestions.question_data（JSONB）に保存される。主要項目:

- id / cloudId
- category
- chapter / unit
- question
- type
- options
- answer
- correctAnswers
- correctOrder
- explanation
- difficulty
- requiredKeywords
- keywordAliases
- imageUrl
- templateId
- hostOnly（旧版のホスト専用判定。新設計では権限を別レイヤーで検証する）

データ項目は種類によって任意。保存時に既存JSONBの意味を壊さない。

### 4.2 教科・カテゴリー

V1の登録・生成機能で使われる教科:

- 現代の国語
- 言語文化
- 英コミュ
- 論評
- 数1
- 数A
- 生物
- 物理
- 地理
- 歴史
- 情報

テンプレ問題が存在する教科と、登録可能な教科は同一ではない。

### 4.3 問題形式

- written: 記述
- explain: 説明せよ
- single: 単一選択
- multiple: 複数選択
- ordering: 並べ替え

正答の表現は形式ごとに異なる。単一・複数選択ではcorrectAnswersの配列インデックス、並べ替えではcorrectOrder、記述・説明ではanswerとキーワード等を使用する。

### 4.4 難易度

新しいUIの正規値はeasy / normal / hard。旧データのbasic / standard / advancedも読み取り時に正規化する。

## 5. テンプレ問題

V1のテンプレ問題は独立した画面で、カテゴリー絞り込み、問題一覧、詳細確認、個別追加、複数選択、一括追加、追加済み判定を持つ。

後続V1スナップショットのデータ構成を解析した結果:

| 分野 | 問題数 |
|---|---:|
| 生物 | 200 |
| 地理 | 68 |
| 物理 | 42 |
| 情報 | 148 |
| 歴史 | 327 |
| 合計 | 785 |

歴史327問は、139個の基礎事実から作る記述・単一選択278問、説明問題20問、メモ用事実12件から作る記述・単一選択24問、説明問題5問で構成される。

追加時は元テンプレIDをtemplateIdとして保持し、ユーザーの問題集に独立した問題として保存する。二重追加を防止する。追加済み判定はquestions内のtemplateIdを参照する。

## 6. 暗記モード・学習・苦手管理

### 6.1 出題設定

- 出題数: 5 / 10 / 20 / 30 / 50 / 100 / 150 / 200 / 250 / 300
- カテゴリー
- 章・単元
- 問題形式
- 難易度
- 条件に合う問題数の表示
- 問題が不足する場合は利用可能数を上限に出題

300問上限は後続V1改善で追加された機能。旧V1の100問上限へ戻さない。

### 6.2 出題選択

- 通常学習ではランダム性を保ちつつ、苦手スコアを考慮して優先出題する。
- 苦手学習ではmanual_reviewを最優先し、その後weakness_scoreの高い順。
- カテゴリー・章・形式・難易度で絞った後に選ぶ。
- 選択肢はセッションごとにシャッフルし、正解インデックスも対応させる。
- セッション内の出題順・回答は途中再開時に維持する。

### 6.3 正誤と進捗

question_progressの主な項目:

- wrong_count
- weakness_score
- consecutive_correct
- mastered
- manual_review
- last_answered_at
- last_asked_at

V1の基本ルール:

- 不正解: wrong_countとweakness_scoreを増加、連続正解数をリセット。
- 正解: weakness_scoreを1減らす（0未満にはしない）、連続正解数を増やす。
- 連続正解3回でmastered=true。
- 苦手スコアが0になったとき、最も長く出題されていない習得済み問題を復活させる仕組みがある。
- 手動復習チェックはmanual_reviewで保持し、苦手一覧の最優先にする。

### 6.4 採点

- 単一・複数選択は正解インデックスの集合で判定。
- 並べ替えはcorrectOrderと回答順を比較。
- 記述は表記ゆれ・意味・計算式・単位等を考慮する。
- 説明問題は必須キーワード等のローカル判定とAI採点を組み合わせる。
- AI採点に失敗した場合はローカル判定へ戻す。
- 「わからない」/空欄は不正解として記録する。
- 回答内容は答え合わせが終わるまで保持する。
- 同じ問題の学習記録を二重登録しない。
- 回答時点のquestion_snapshotをstudy_recordsに保存する。

### 6.5 結果

- 正答数・正答率
- 円形の結果グラフ
- 正解・不正解・未回答の問題一覧
- 問題単位の学習状況
- 次回の復習へつなぐ情報

## 7. 問題管理画面

- 手動登録
- 複数問の一括登録
- 一覧、検索・絞り込み
- カテゴリー・章・難易度・形式の管理
- 編集・削除
- 手動復習チェック
- 説明問題の模範解答、必須キーワード、別表現（keywordAliases）
- 並べ替え問題の正しい順序
- 問題に紐づく画像

問題本体を削除してもstudy_recordsは統計履歴として保持する。進捗行は対象問題に合わせて整理する。

## 8. AI問題生成

- 教科を選択し、3〜5問を生成する。
- 写真、PDF、TXT、MD、CSVを読み取り対象にできる。
- 最大3ファイル。
- 画像は12MB以下、PDFは5MB以下、テキスト抽出は最大12,000文字。
- 生成問題は通常の問題形式・必須キーワードを備え、保存後は通常の問題集で使える。
- 添付データをAIへ渡す前に形式・サイズ・入力内容を検証する。

## 9. AIチャット

### 9.1 会話と履歴

- 会話履歴の一覧・切り替え。
- chat_messages.metadata.session_idでセッションを分離。
- 旧データでsession_idがない場合、45分以上の空白を境に会話を推定して表示する。
- chat_memoriesに長期学習メモリを保存する。
- AIチャットから学習中の問題、直近で答え合わせした問題、学習履歴、問題一覧を参照できる。
- @ショートカット、ショートカット表示切替、思考中ステータス、添付ファイル表示を維持する。

### 9.2 意図と機能

意図の主な分類:

- question
- follow_up
- weakness
- analysis
- explain

主な処理:

- 登録済み問題から出題
- 明示的な新規問題生成
- 学習状況・正答率・苦手分野の分析
- 苦手問題の復習問題生成
- 今解いている問題や直近の回答の解説
- 数式・計算の説明
- 画像/PDF/テキストの読み取り
- 学習メモリの保存・再利用
- 個人用確認テストの生成

「問題を出して」と「新しい問題を生成して」を混同しない。明示的な生成依頼以外は、原則として登録済み問題を優先する。

### 9.3 添付

- 画像は12MB以下。
- PDFは5MB以下。
- テキストは1MB以下。
- 生成画面とチャット画面で制限が異なるため、共通制限にまとめて互換性を壊さない。

### 9.4 レイアウト・キーボード

- メッセージ一覧のみをスクロールさせる。
- 入力欄・ショートカット・添付プレビューの積み上げ順を維持する。
- キーボード開閉後に入力欄と一覧が元の位置へ復帰する。
- iOS PWAのVisualViewport変化を扱うが、offsetTopを親画面のtop補正に足して二重移動させない。
- 旧実装の固定高さ補正やCSS !importantの積み重ねは再利用しない。

## 10. Python Lab

- Pyodideを使ったPython実行。
- 実行環境はsandbox属性allow-scriptsのiframe内に隔離。
- postMessageでコードを渡し、実行結果を受け取る。
- 実行タイムアウトを持つ。
- 画像データ量、音声データ量、転送時間などの学習用計算例を持つ。
- 新実装でもメイン画面のJavaScript実行環境と分離する。

## 11. AIエンジン・ホスト機能

### 11.1 ローカルAIロジック

- 日本語の要求解析・意図判定
- 会話コンテキスト
- 記述・計算回答の判定
- 知識ベース構築・検索・信頼度
- 学習プロフィール・苦手分析・適応型出題
- 推論計画・根拠ランキング・回答検証
- 説明問題のローカル採点
- 自律学習・個人知識保存・履歴学習
- 改善機会の検出・提案生成
- JavaScript AST解析・コード生成・安全検証
- プロジェクトソース解析
- 開発推論レポート
- メンター・スキル提案・採用済みスキル実行
- 正解時の効果音

### 11.2 ホスト専用画面

- AIレポート（未知語・不明点の報告）
- AI自己改善の観測・提案・コード草案
- Gemini/API利用量・プロバイダー状態・接続テスト
- 能力開発センター（メンター、反論、改善計画、スキル生成・検証・採用、意図判定ベンチマーク）

ホスト専用UIの表示だけでなく、Edge Function・DB側でも権限を確認する。

## 12. Supabaseデータ契約

現行Supabaseプロジェクトは既に利用中のデータを保持している。新アプリは既存プロジェクトを継続利用し、初期段階でテーブル削除・全件初期化・破壊的マイグレーションを行わない。

監査時に確認したpublicテーブル20個:

- questions
- question_progress
- study_records
- study_settings
- chat_messages
- chat_memories
- ai_reports
- ai_improvement_observations
- ai_improvement_proposals
- ai_improvement_code_drafts
- gemini_api_usage_limits
- gemini_api_usage_events
- cloudflare_ai_neuron_usage
- cloudflare_ai_neuron_budget_reservations
- personal_knowledge
- shared_knowledge
- studyai_phrase_knowledge
- studyai_mentor_lessons
- studyai_skill_proposals
- studyai_skill_registry

監査時点のデータ件数は参考スナップショットであり、固定値ではない。questions 5,469行、study_records 1,597行、question_progress 804行、chat_messages 1,150行など、既存データが存在することを確認した。

### 12.1 主要な保存ルール

- questions: user_id + question_data(JSONB)
- question_progress: user_id + question_idを基準に苦手・習得・復習状態を保存
- study_records: 正誤、question_id、question_snapshotを保存
- study_settings: daily_goal
- chat_messages: role/content/metadata。セッションIDやカード情報はmetadataを使う
- chat_memories: ユーザーの長期学習メモリ
- AI関連テーブル: レポート、観測、提案、コード草案、利用量、個人知識、スキル等

既存データのquestion_dataとquestion_snapshotを新アプリのドメインモデルに変換するアダプターを設ける。画面コンポーネントからSupabaseの生データ形状を直接扱わせない。

## 13. Supabase Edge Functions

現行プロジェクトに存在するEdge Functions:

- studyai-gemini-assistant
- studyai-gemini-mentor
- studyai-skill-builder
- analyze-unknown-phrase
- report-unknown-phrase

監査時の稼働バージョンはそれぞれ64 / 18 / 6 / 7 / 8。

重要: studyai-gemini-assistantの稼働中コードは、V1リポジトリ内のコードと完全一致しない。稼働中v64には、出題ルート分類、説明採点プロバイダー切替、Cloudflare/Groqフォールバック、利用量管理、プライバシー検査等が含まれる。新フロントエンドは稼働中のAPI契約に合わせる。旧Edge Functionをコピー・上書き・再デプロイしない。

確認済みの主なmode:

- classify_question_route
- classify_study_explanation_route
- provider_status
- cloudflare_fallback_test
- groq_fallback_test
- groq_connection_test
- explanation_grade
- written_grade
- personalized_test
- generate_questions

説明採点ではCloudflare選択時の失敗をGeminiへ切り替える処理、Gemini側のモデル切替、利用量管理がある。API利用量管理そのものが停止した場合は安全のため処理を止める。

## 14. 旧実装から学んだレイアウト上のリスク

V1のCSSは、App.cssだけで約7,600行・1,800超の!important、ChatAI.cssにも約2,600行・700超の!importantがある。ChatAI専用レイアウトCSSにも!importantが多い。複数画面・body・root・固定要素の指定が重なっている。

新実装では以下を設計条件とする。

1. safe-areaを適用する場所はアプリシェルの一か所に統一する。
2. 各画面がsafe-areaを重ねて加算しない。
3. ヘッダー、画面コンテンツ、ボトムナビの高さ・スクロール責務を明確に分ける。
4. body/rootへの画面別グローバルCSSを禁止する。
5. 画面ごとのCSSを名前空間化し、他画面へ漏らさない。
6. 固定値のtop補正、translateY補正、キーボード補正定数を安易に追加しない。
7. キーボードが開くときはAIチャットの内部レイアウトだけを変え、他画面の座標系を変更しない。
8. iPhone実機/PWAで、通常時・入力中・送信後・キーボード閉鎖後・画面遷移後を検証する。

## 15. 新アーキテクチャ方針

旧コードを移植せず、以下の責務分離で新規実装する。

- app: 起動、認証状態、画面遷移、全体シェル
- design-system: 色、余白、文字、角丸、影、動き、アイコンの仕様
- domain: Question、StudyProgress、StudySession、ChatSession等の型・ルール
- data: Supabase repository、JSONB変換、エラー処理
- application: 問題登録、テンプレ追加、出題、採点、進捗更新、会話管理のユースケース
- features: 各画面の独立機能
- ai: Edge Function呼び出しアダプター、ローカル判定、応答検証
- platform: iOS/PWA viewport、safe-area、キーボード、インストール

UIからDBへの直接アクセスをなくし、ユースケースとrepository経由にする。問題の正誤判定、弱点スコア、セッション復元、テンプレ重複判定などは画面から独立した純粋ロジックとしてテストする。

## 16. 実装順序と完了条件

1. V1全画面・機能・DB・Edge Functionの仕様監査を完了し、本書を確定する。
2. 新ドメインモデル、JSONB変換、Supabase repositoryを実装し、既存データを読み取り検証する。
3. アプリシェル、safe-area、画面スクロール、ボトムナビを実装する。
4. 認証、ホーム、MyPageを実装する。
5. 問題登録・一括登録・一覧・編集・削除・テンプレ問題を実装する。
6. 暗記モード・300問・苦手優先・途中再開・採点・進捗・結果を実装する。
7. AIチャット・履歴・長期メモリ・@ショートカット・添付・学習文脈を実装する。
8. AI問題生成、Python Lab、ホスト機能を実装する。
9. 単体・データ契約・Edge Function契約・PWAビルド・iPhone実機テストを行う。
10. 機能欠落がないことを確認してからmainへ反映する。

各段階でビルド成功だけを完了条件にしない。既存DBの読み書き、画面操作、iPhone実機表示、キーボード開閉、履歴・途中再開まで検証する。

## 17. 未完了監査項目

- 全画面の見た目の寸法・余白・動きの基準をスクリーンショットと照合して確定する。
- 300問セッションの端数・不足時・途中再開・重複出題の境界テスト。
- テンプレ785問の実行時ロード数・カテゴリー別件数・重複IDテスト。
- 旧V1 Edge Function呼び出しpayloadと稼働中v64の全mode/responseの契約テスト。
- MyPage、AIレポート、自己改善、Gemini利用量、能力開発センターの操作フローを個別に検証。
- 既存DBのRLS/権限・RPCの読み取り監査。新アプリの実装中に既存ポリシーを変更しない。
- iOS Safari/PWAのsafe-area・キーボード・画面遷移の実機検証。

この文書の監査項目がすべて解決し、テスト可能な仕様になった時点で「V1解析完了」とする。
