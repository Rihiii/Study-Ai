import SwiftUI
import Combine

@main
struct StudyAIApp: App {
    @StateObject private var session = AppSession()
    @AppStorage("studyai.appearance") private var appearance = "system"

    var body: some Scene {
        WindowGroup {
            Group {
                if session.isRestoring {
                    ProgressView("StudyAIを起動中…")
                } else if session.isSignedIn {
                    NativeTabView()
                        .environmentObject(session)
                } else {
                    SignInScreen()
                        .environmentObject(session)
                }
            }
            .preferredColorScheme(appearance == "light" ? .light : appearance == "dark" ? .dark : nil)
        }
    }
}

@MainActor
final class AppSession: ObservableObject {
    @Published var isRestoring = true
    @Published var isSignedIn = false
    @Published var questions: [StudyQuestion] = []
    @Published var dailyGoal = 20
    @Published var errorMessage: String?
    @Published var isLoading = false

    private let backend = SupabaseService.shared

    init() {
        isSignedIn = backend.isSignedIn
        isRestoring = false
        if isSignedIn { Task { await refresh() } }
    }

    func signIn(email: String, password: String) async {
        do {
            try await backend.signIn(email: email, password: password)
            isSignedIn = true
            await refresh()
            errorMessage = nil
        } catch { errorMessage = error.localizedDescription }
    }

    func signUp(email: String, password: String) async {
        do {
            try await backend.signUp(email: email, password: password)
            isSignedIn = backend.isSignedIn
            await refresh()
            errorMessage = nil
        } catch { errorMessage = error.localizedDescription }
    }

    func signOut() async {
        await backend.signOut()
        isSignedIn = false
        questions = []
    }

    func refresh() async {
        guard isSignedIn else { return }
        isLoading = true
        defer { isLoading = false }
        do {
            async let loadedQuestions = backend.loadQuestions()
            async let goal = backend.loadDailyGoal()
            questions = try await loadedQuestions
            dailyGoal = try await goal
            errorMessage = nil
        } catch { errorMessage = error.localizedDescription }
    }

    func addQuestion(_ question: StudyQuestion) async throws {
        try await backend.saveQuestion(question)
        await refresh()
    }

    func deleteQuestion(_ question: StudyQuestion) async throws {
        guard let id = question.cloudID else { return }
        try await backend.removeQuestion(cloudID: id)
        questions.removeAll { $0.cloudID == id }
    }
}

private struct NativeTabView: View {
    var body: some View {
        TabView {
            NavigationStack { HomeScreen() }
                .tabItem { Label("ホーム", systemImage: "house.fill") }
            NavigationStack { QuestionsScreen() }
                .tabItem { Label("問題", systemImage: "books.vertical.fill") }
            NavigationStack { StudyScreen() }
                .tabItem { Label("学習", systemImage: "brain.head.profile") }
            NavigationStack { WeakScreen() }
                .tabItem { Label("苦手", systemImage: "chart.bar.xaxis") }
            NavigationStack { NativeChatScreen() }
                .tabItem { Label("AIチャット", systemImage: "sparkles") }
            NavigationStack { AccountScreen() }
                .tabItem { Label("マイページ", systemImage: "person.crop.circle") }
        }
        .tint(.green)
    }
}

private struct HomeScreen: View {
    @EnvironmentObject private var session: AppSession
    var body: some View {
        List {
            Section("今日の目標") {
                HStack {
                    Label("目標問題数", systemImage: "target")
                    Spacer()
                    Text("\(session.dailyGoal)問").fontWeight(.semibold)
                }
            }
            Section("問題集") {
                HStack { Text("登録問題"); Spacer(); Text("\(session.questions.count)問").foregroundStyle(.secondary) }
                HStack { Text("教科数"); Spacer(); Text("\(Set(session.questions.map(\\.category)).count)教科").foregroundStyle(.secondary) }
            }
            if let error = session.errorMessage {
                Section("接続状況") { Text(error).foregroundStyle(.red).font(.footnote) }
            }
        }
        .navigationTitle("StudyAI")
        .refreshable { await session.refresh() }
        .task { if session.questions.isEmpty { await session.refresh() } }
    }
}

private struct QuestionsScreen: View {
    @EnvironmentObject private var session: AppSession
    @State private var showingRegister = false
    @State private var searchText = ""

    private var filtered: [StudyQuestion] {
        guard !searchText.isEmpty else { return session.questions }
        return session.questions.filter {
            $0.question.localizedCaseInsensitiveContains(searchText) ||
            $0.category.localizedCaseInsensitiveContains(searchText) ||
            ($0.chapter ?? "").localizedCaseInsensitiveContains(searchText)
        }
    }

    var body: some View {
        List {
            if session.isLoading { ProgressView() }
            ForEach(filtered) { item in
                VStack(alignment: .leading, spacing: 5) {
                    Text(item.question).font(.body).lineLimit(3)
                    HStack {
                        Text(item.category)
                        if let chapter = item.chapter, !chapter.isEmpty { Text("・\(chapter)") }
                        Spacer()
                        Text(item.difficulty == "hard" ? "難しい" : item.difficulty == "easy" ? "簡単" : "普通")
                    }
                    .font(.caption).foregroundStyle(.secondary)
                }
                .swipeActions {
                    if item.cloudID != nil {
                        Button(role: .destructive) {
                            Task { try? await session.deleteQuestion(item) }
                        } label: { Label("削除", systemImage: "trash") }
                    }
                }
            }
            if filtered.isEmpty && !session.isLoading {
                EmptyStateView(title: "問題がありません", symbol: "books.vertical", detail: "右上の＋から問題を登録できます。")
            }
        }
        .searchable(text: $searchText, prompt: "問題・教科・章を検索")
        .navigationTitle("問題一覧")
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { showingRegister = true } label: { Image(systemName: "plus") }
            }
        }
        .sheet(isPresented: $showingRegister) { NavigationStack { RegisterQuestionScreen() } }
        .refreshable { await session.refresh() }
    }
}

private struct RegisterQuestionScreen: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    @State private var question = ""
    @State private var category = "現代の国語"
    @State private var chapter = ""
    @State private var answer = ""
    @State private var explanation = ""
    @State private var difficulty = "normal"
    @State private var saving = false
    @State private var error: String?
    private let categories = ["現代の国語","言語文化","英コミュ","論評","数1","数A","生物","物理","地理","歴史","情報"]

    var body: some View {
        Form {
            Section("問題") {
                TextField("問題文", text: $question, axis: .vertical).lineLimit(3...7)
                Picker("教科", selection: $category) {
                    ForEach(categories, id: \.self) { Text($0) }
                }
                TextField("章（任意）", text: $chapter)
                Picker("難易度", selection: $difficulty) {
                    Text("簡単").tag("easy")
                    Text("普通").tag("normal")
                    Text("難しい").tag("hard")
                }
            }
            Section("解答") {
                TextField("正解", text: $answer, axis: .vertical)
                TextField("解説（任意）", text: $explanation, axis: .vertical)
            }
            if let error { Text(error).foregroundStyle(.red) }
            Button(saving ? "保存中…" : "クラウドに保存") {
                Task {
                    saving = true
                    defer { saving = false }
                    do {
                        try await session.addQuestion(StudyQuestion(question: question, category: category,
                            chapter: chapter, answer: answer, explanation: explanation, difficulty: difficulty))
                        dismiss()
                    } catch { self.error = error.localizedDescription }
                }
            }
            .disabled(question.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ||
                      answer.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || saving)
        }
        .navigationTitle("問題登録")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .topBarLeading) { Button("閉じる") { dismiss() } } }
    }
}

private struct StudyScreen: View {
    @EnvironmentObject private var session: AppSession
    @State private var current: StudyQuestion?
    @State private var answer = ""
    @State private var checked = false

    var body: some View {
        Form {
            Section {
                Button("ランダムに出題") {
                    current = session.questions.randomElement()
                    answer = ""
                    checked = false
                }
                .disabled(session.questions.isEmpty)
            }
            if let item = current {
                Section(item.category + (item.chapter.map { "・" + $0 } ?? "")) {
                    Text(item.question).font(.headline)
                    TextField("回答を入力", text: $answer, axis: .vertical)
                    Button("答えを見る") { checked = true }
                    if checked {
                        Text("正解：\(item.answer ?? "登録された解答がありません")")
                            .fontWeight(.semibold)
                        if let explanation = item.explanation, !explanation.isEmpty {
                            Text(explanation).foregroundStyle(.secondary)
                        }
                    }
                }
            } else {
                EmptyStateView(title: "学習を始めましょう", symbol: "brain.head.profile", detail: "ランダムに出題を押すと問題が表示されます。")
            }
        }
        .navigationTitle("学習モード")
    }
}

private struct WeakScreen: View {
    @EnvironmentObject private var session: AppSession
    var body: some View {
        List {
            EmptyStateView(title: "弱点データは準備中です", symbol: "chart.bar.xaxis", detail: "既存のquestion_progressとstudy_recordsをSwiftで接続中です。")
        }
        .navigationTitle("苦手問題")
    }
}

private struct NativeChatScreen: View {
    @State private var message = ""
    @State private var messages: [String] = []
    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 12) {
                    ForEach(Array(messages.enumerated()), id: \.offset) { _, item in
                        Text(item).frame(maxWidth: .infinity, alignment: .leading)
                            .padding(12).background(.thinMaterial, in: RoundedRectangle(cornerRadius: 14))
                    }
                    if messages.isEmpty {
                        EmptyStateView(title: "StudyAI チャット", symbol: "sparkles", detail: "AIエンジン・会話履歴・長期記憶は移植作業中です。")
                    }
                }.padding()
            }
            Divider()
            HStack {
                TextField("StudyAIに質問する…", text: $message, axis: .vertical).lineLimit(1...4)
                    .textFieldStyle(.roundedBorder)
                Button {
                    let text = message.trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !text.isEmpty else { return }
                    messages.append(text)
                    message = ""
                } label: { Image(systemName: "arrow.up.circle.fill").font(.system(size: 30)) }
            }.padding().background(.bar)
        }
        .navigationTitle("AIチャット")
        .navigationBarTitleDisplayMode(.inline)
    }
}

private struct AccountScreen: View {
    @EnvironmentObject private var session: AppSession
    @AppStorage("studyai.appearance") private var appearance = "system"
    var body: some View {
        Form {
            Section("テーマ") {
                Picker("表示", selection: $appearance) {
                    Text("端末に合わせる").tag("system")
                    Text("ライト").tag("light")
                    Text("ダーク").tag("dark")
                }
            }
            Section("アカウント") {
                Button("ログアウト", role: .destructive) { Task { await session.signOut() } }
            }
        }
        .navigationTitle("マイページ")
    }
}

private struct SignInScreen: View {
    @EnvironmentObject private var session: AppSession
    @State private var email = ""
    @State private var password = ""
    @State private var createAccount = false
    @State private var isSubmitting = false

    var body: some View {
        NavigationStack {
            Form {
                Section(createAccount ? "新規登録" : "ログイン") {
                    TextField("メールアドレス", text: $email)
                        .textInputAutocapitalization(.never).keyboardType(.emailAddress).autocorrectionDisabled()
                    SecureField("パスワード", text: $password)
                    Button(createAccount ? "アカウントを作成" : "ログイン") {
                        Task {
                            isSubmitting = true
                            if createAccount { await session.signUp(email: email, password: password) }
                            else { await session.signIn(email: email, password: password) }
                            isSubmitting = false
                        }
                    }.disabled(email.isEmpty || password.isEmpty || isSubmitting)
                    Button(createAccount ? "ログインに切り替え" : "新規登録に切り替え") {
                        createAccount.toggle()
                    }
                }
                if let error = session.errorMessage {
                    Section { Text(error).foregroundStyle(.red) }
                }
            }
            .navigationTitle("StudyAI")
        }
    }
}

private struct EmptyStateView: View {
    let title: String
    let symbol: String
    let detail: String
    var body: some View {
        VStack(spacing: 10) {
            Image(systemName: symbol).font(.system(size: 34)).foregroundStyle(.secondary)
            Text(title).font(.headline)
            Text(detail).font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity, minHeight: 150)
        .padding()
    }
}
