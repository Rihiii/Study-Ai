# StudyAI iOS (Native Swift)

このディレクトリがStudyAIのネイティブiOSアプリのソースコード置き場です。

## ソースコード

- `StudyAI/StudyAIApp.swift` — SwiftUIアプリ本体、画面、タブ、各画面の状態管理
- `StudyAI/NativeAppConfiguration.swift` — アプリ名・Bundle ID・最低対応iOSの設定値
- `StudyAI/StudyModels.swift` — 問題・学習記録・AI応答などのデータモデル
- `StudyAI/SupabaseService.swift` — Supabase認証、データ取得・保存、AI Edge Functionとの通信
- `project.yml` — XcodeGenプロジェクト設定

React/ViteのPWAコードとは独立しています。ネイティブiOS版の変更はこのディレクトリ内のSwiftファイルを編集してください。

## IPAビルド

GitHub Actionsの `.github/workflows/build-ios-ipa.yml` がこのディレクトリからXcodeプロジェクトを生成し、IPAを作成します。

GitHubの Actions から **Build StudyAI Native Swift IPA** を実行し、成功したRunのArtifactsにある `StudyAI-Native-Swift-IPA` を取得してください。

現在のCI成果物はコード署名なしです。実機へのインストールにはAppleの署名が別途必要です。SupabaseのProject URLとPublishable Keyは `NativeAppConfiguration.swift` にクライアント用設定として含めています（Publishable KeyはiOSクライアントで使用する公開可能なキーです）。必要な場合はGitHub Actionsの `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` または従来の `VITE_` 名のSecretsで上書きできます。
