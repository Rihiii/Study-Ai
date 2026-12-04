import SwiftUI

@main
struct StudyAIApp: App {
    @AppStorage("studyai.appearance") private var appearance = "system"

    var body: some Scene {
        WindowGroup {
            StudyAITabRoot()
                .preferredColorScheme(colorScheme)
        }
    }

    private var colorScheme: ColorScheme? {
        switch appearance {
        case "light": return .light
        case "dark": return .dark
        default: return nil
        }
    }
}

private enum StudyAITab: Hashable {
    case home, questions, study, weak, chat, account
}

struct StudyAITabRoot: View {
    @State private var selectedTab: StudyAITab = .home

    var body: some View {
        TabView(selection: $selectedTab) {
            NavigationStack { HomeScreen() }
                .tabItem { Label("ホーム", systemImage: "house.fill") }
                .tag(StudyAITab.home)

            NavigationStack { QuestionsScreen() }
                .tabItem { Label("問題", systemImage: "books.vertical.fill") }
                .tag(StudyAITab.questions)

            NavigationStack { StudyScreen() }
                .tabItem { Label("学習", systemImage: "brain.head.profile") }
                .tag(StudyAITab.study)

            NavigationStack { WeakQuestionsScreen() }
                .tabItem { Label("苦手", systemImage: "chart.bar.xaxis") }
                .tag(StudyAITab.weak)

            NavigationStack { ChatScreen() }
                .tabItem { Label("AIチャット", systemImage: "sparkles") }
                .tag(StudyAITab.chat)

            NavigationStack { AccountScreen() }
                .tabItem { Label("マイページ", systemImage: "person.crop.circle") }
                .tag(StudyAITab.account)
        }
        .tint(.green)
    }
}

private struct HomeScreen: View {
    var body: some View {
        List {
            Section("今日の学習") {
                Label("今日の学習状況", systemImage: "chart.pie")
                Label("今日の目標", systemImage: "target")
            }
            Section("StudyAI") {
                Text("学習データを読み込む機能は、既存Supabase構造を確認してSwiftで接続します。")
                    .foregroundStyle(.secondary)
            }
        }
        .navigationTitle("StudyAI")
    }
}

private struct QuestionsScreen: View {
    var body: some View {
        List {
            Section {
                Text("問題データの取得・検索・編集をSwiftで実装します。")
                    .foregroundStyle(.secondary)
            }
        }
        .navigationTitle("問題一覧")
    }
}

private struct StudyScreen: View {
    var body: some View {
        List {
            Section {
                Text("出題、回答入力、採点、解説、学習記録をSwiftで実装します。")
                    .foregroundStyle(.secondary)
            }
        }
        .navigationTitle("学習モード")
    }
}

private struct WeakQuestionsScreen: View {
    var body: some View {
        List {
            Section {
                Text("正答率や学習履歴から弱点問題を表示します。")
                    .foregroundStyle(.secondary)
            }
        }
        .navigationTitle("苦手問題")
    }
}

private struct ChatScreen: View {
    @State private var message = ""

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(spacing: 14) {
                    Image(systemName: "sparkles")
                        .font(.system(size: 38))
                        .foregroundStyle(.secondary)
                    Text("StudyAI チャット")
                        .font(.title2.bold())
                    Text("AIエンジンと会話履歴をSwiftから接続します。")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                .frame(maxWidth: .infinity, minHeight: 320)
            }
            Divider()
            HStack(alignment: .bottom, spacing: 10) {
                TextField("StudyAIに質問する…", text: $message, axis: .vertical)
                    .lineLimit(1...5)
                    .textFieldStyle(.roundedBorder)
                Button {
                    // AI request handling is added with the native AI service.
                } label: {
                    Image(systemName: "arrow.up.circle.fill")
                        .font(.system(size: 30))
                }
                .disabled(message.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }
            .padding()
            .background(.bar)
        }
        .navigationTitle("AIチャット")
        .navigationBarTitleDisplayMode(.inline)
    }
}

private struct AccountScreen: View {
    @AppStorage("studyai.appearance") private var appearance = "system"

    var body: some View {
        Form {
            Section("表示テーマ") {
                Picker("テーマ", selection: $appearance) {
                    Text("端末に合わせる").tag("system")
                    Text("ライト").tag("light")
                    Text("ダーク").tag("dark")
                }
            }
            Section("アカウント") {
                Text("Supabase認証・プロフィール・学習目標を接続します。")
                    .foregroundStyle(.secondary)
            }
        }
        .navigationTitle("マイページ")
    }
}
