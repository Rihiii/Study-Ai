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
    @Published var isHostAccount = false
    @Published var questions: [StudyQuestion] = []
    @Published var progress: [NativeQuestionProgress] = []
    @Published var dailyGoal = 20
    @Published var errorMessage: String?
    @Published var isLoading = false

    private let backend = SupabaseService.shared

    init() {
        isSignedIn = backend.isSignedIn
        isHostAccount = backend.currentUserEmail?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == "23j116@kaetsuariake.ed.jp"
        isRestoring = false
        if isSignedIn {
            Task {
                if backend.currentUserEmail == nil {
                    if let email = try? await backend.loadCurrentUserEmail() {
                        isHostAccount = email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == "23j116@kaetsuariake.ed.jp"
                    }
                }
                await refresh()
            }
        }
    }

    func signIn(email: String, password: String) async {
        do {
            try await backend.signIn(email: email, password: password)
            isHostAccount = email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == "23j116@kaetsuariake.ed.jp"
            isSignedIn = true
            await refresh()
            errorMessage = nil
        } catch { errorMessage = error.localizedDescription }
    }

    func signUp(email: String, password: String) async {
        do {
            try await backend.signUp(email: email, password: password)
            isHostAccount = email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == "23j116@kaetsuariake.ed.jp"
            isSignedIn = backend.isSignedIn
            await refresh()
            errorMessage = nil
        } catch { errorMessage = error.localizedDescription }
    }

    func signOut() async {
        await backend.signOut()
        isSignedIn = false
        isHostAccount = false
        questions = []
        progress = []
    }

    func refresh() async {
        guard isSignedIn else { return }
        isLoading = true
        defer { isLoading = false }
        do {
            async let loadedQuestions = backend.loadQuestions()
            async let loadedProgress = backend.loadQuestionProgress()
            async let goal = backend.loadDailyGoal()
            questions = try await loadedQuestions
            progress = try await loadedProgress
            dailyGoal = try await goal
            errorMessage = nil
        } catch { errorMessage = error.localizedDescription }
    }

    func addQuestion(_ question: StudyQuestion) async throws {
        try await backend.saveQuestion(question)
        await refresh()
    }

    func updateDailyGoal(_ value: Int) async throws {
        let safeValue = min(300, max(1, value))
        try await backend.saveDailyGoal(safeValue)
        dailyGoal = safeValue
    }

    func deleteQuestion(_ question: StudyQuestion) async throws {
        guard let id = question.cloudID else { return }
        try await backend.removeQuestion(cloudID: id)
        questions.removeAll { $0.cloudID == id }
    }
}

private struct NativeTabView: View {
    @EnvironmentObject private var session: AppSession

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
        .tint(session.isHostAccount ? .purple : .green)
    }
}

private struct HomeScreen: View {
    @EnvironmentObject private var session: AppSession
    var body: some View {
        List {
            if session.isHostAccount {
                Section {
                    Label("ホストアカウント", systemImage: "crown.fill")
                        .foregroundStyle(.purple)
                    Text("管理者向けの表示です。").font(.caption).foregroundStyle(.secondary)
                }
            }
            Section("今日の目標") {
                Stepper(value: Binding(get: { session.dailyGoal }, set: { value in
                    Task { try? await session.updateDailyGoal(value) }
                }), in: 1...300, step: 1) {
                    Label("1日の目標：\(session.dailyGoal)問", systemImage: "target")
                }
            }
            Section("問題集") {
                HStack { Text("登録問題"); Spacer(); Text("\(session.questions.count)問").foregroundStyle(.secondary) }
                HStack { Text("教科数"); Spacer(); Text("\(Set(session.questions.map(\.category)).count)教科").foregroundStyle(.secondary) }
            }
            if let error = session.errorMessage {
                Section("接続状況") { Text(error).foregroundStyle(.red).font(.footnote) }
            }
        }
        .navigationTitle(NativeAppConfiguration.displayName)
        .refreshable { await session.refresh() }
        .task { if session.questions.isEmpty { await session.refresh() } }
    }
}

private struct QuestionsScreen: View {
    @EnvironmentObject private var session: AppSession
    @State private var showingRegister = false
    @State private var showingGenerator = false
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
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button { showingGenerator = true } label: { Image(systemName: "sparkles") }
                Button { showingRegister = true } label: { Image(systemName: "plus") }
            }
        }
        .sheet(isPresented: $showingRegister) { NavigationStack { RegisterQuestionScreen() } }
        .sheet(isPresented: $showingGenerator) { NavigationStack { GenerateQuestionsScreen() } }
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

private struct GenerateQuestionsScreen: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    @State private var prompt = ""
    @State private var subject = "生物"
    @State private var count = 5
    @State private var generated: [StudyQuestion] = []
    @State private var isGenerating = false
    @State private var error: String?
    private let subjects = ["現代の国語","言語文化","英コミュ","論評","数1","数A","生物","物理","地理","歴史","情報"]

    var body: some View {
        Form {
            Section("作成条件") {
                Picker("教科", selection: $subject) {
                    ForEach(subjects, id: \.self) { Text($0) }
                }
                Stepper("問題数：\(count)問", value: $count, in: 1...20)
                TextField("単元・範囲・出題条件", text: $prompt, axis: .vertical).lineLimit(2...5)
                Button(isGenerating ? "生成中…" : "AIで問題を生成") {
                    Task { await generate() }
                }
                .disabled(prompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || isGenerating)
            }
            if let error { Section { Text(error).foregroundStyle(.red) } }
            if !generated.isEmpty {
                Section("生成結果：\(generated.count)問") {
                    ForEach(generated) { item in
                        VStack(alignment: .leading, spacing: 5) {
                            Text(item.question).fontWeight(.semibold)
                            Text("答え：\(item.answer ?? "未設定")").font(.caption).foregroundStyle(.secondary)
                        }
                    }
                    Button("すべて問題集に保存") {
                        Task { await saveAll() }
                    }
                    .disabled(isGenerating)
                }
            }
        }
        .navigationTitle("AI問題生成")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .topBarLeading) { Button("閉じる") { dismiss() } } }
    }

    @MainActor
    private func generate() async {
        isGenerating = true
        defer { isGenerating = false }
        do {
            generated = try await SupabaseService.shared.generateQuestions(
                prompt: prompt, subject: subject, count: count
            )
            error = nil
        } catch { self.error = error.localizedDescription }
    }

    @MainActor
    private func saveAll() async {
        isGenerating = true
        defer { isGenerating = false }
        do {
            for question in generated {
                var item = question
                item.cloudID = nil
                try await session.addQuestion(item)
            }
            dismiss()
        } catch { self.error = error.localizedDescription }
    }
}

private struct StudyScreen: View {
    @EnvironmentObject private var session: AppSession
    @State private var current: StudyQuestion?
    @State private var answer = ""
    @State private var selectedOptions: Set<Int> = []
    @State private var orderOptions: [String] = []
    @State private var checked = false
    @State private var resultText: String?
    @State private var isSaving = false

    var body: some View {
        Form {
            Section {
                Button("ランダムに出題") {
                    current = session.questions.randomElement()
                    resetAnswerState()
                }
                .disabled(session.questions.isEmpty)
            }
            if let item = current {
                Section(item.category + (item.chapter.map { "・" + $0 } ?? "")) {
                    Text(item.question).font(.headline)
                    if item.type == "single" || item.type == "multiple" {
                        if let options = item.options {
                            ForEach(Array(options.enumerated()), id: \.offset) { index, option in
                                Button {
                                    if item.type == "single" {
                                        selectedOptions = [index]
                                    } else if selectedOptions.contains(index) {
                                        selectedOptions.remove(index)
                                    } else {
                                        selectedOptions.insert(index)
                                    }
                                } label: {
                                    HStack {
                                        Image(systemName: selectedOptions.contains(index)
                                              ? "checkmark.circle.fill" : "circle")
                                        Text(option).multilineTextAlignment(.leading)
                                        Spacer()
                                    }
                                    .foregroundStyle(.primary)
                                }
                                .disabled(checked)
                            }
                        }
                    } else if item.type == "ordering" {
                        ForEach(Array(orderOptions.enumerated()), id: \.offset) { index, option in
                            HStack {
                                Text("\(index + 1). \(option)")
                                Spacer()
                                Button { moveOrderItem(index, by: -1) } label: {
                                    Image(systemName: "arrow.up")
                                }.disabled(index == 0 || checked)
                                Button { moveOrderItem(index, by: 1) } label: {
                                    Image(systemName: "arrow.down")
                                }.disabled(index == orderOptions.count - 1 || checked)
                            }
                        }
                    } else {
                        TextField(item.type == "explain" ? "説明を入力" : "回答を入力",
                                  text: $answer, axis: .vertical)
                            .lineLimit(2...6)
                            .disabled(checked)
                    }
                    Button(isSaving ? "保存中…" : "答え合わせ") {
                        Task { await checkAnswer(item) }
                    }
                    .disabled(checked || isSaving ||
                        (item.type == "single" || item.type == "multiple"
                         ? selectedOptions.isEmpty
                         : item.type == "ordering" ? orderOptions.isEmpty : answer.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty))
                    if let resultText {
                        Text(resultText).fontWeight(.bold)
                            .foregroundStyle(resultText.hasPrefix("正解") ? .green : .red)
                        Text("正解：\(item.answer ?? "解答なし")").fontWeight(.semibold)
                        if let explanation = item.explanation, !explanation.isEmpty {
                            Text(explanation).foregroundStyle(.secondary)
                        }
                    }
                }
            } else {
                EmptyStateView(title: "学習を始めましょう", symbol: "brain.head.profile",
                               detail: "ランダムに出題を押すと問題が表示されます。")
            }
        }
        .navigationTitle("学習モード")
    }

    private func resetAnswerState() {
        answer = ""
        selectedOptions = []
        orderOptions = current?.type == "ordering" ? (current?.options ?? []).shuffled() : []
        checked = false
        resultText = nil
    }

    private func moveOrderItem(_ index: Int, by offset: Int) {
        let destination = index + offset
        guard orderOptions.indices.contains(index), orderOptions.indices.contains(destination) else { return }
        orderOptions.swapAt(index, destination)
    }

    @MainActor
    private func checkAnswer(_ item: StudyQuestion) async {
        let input: String
        let correct: Bool
        switch item.type {
        case "single", "multiple":
            input = selectedOptions.sorted().compactMap { item.options?[$0] }.joined(separator: "、")
            let expected = (item.correctAnswers ?? []).sorted()
            correct = expected == selectedOptions.sorted()
        case "ordering":
            input = orderOptions.joined(separator: "、")
            let expected = item.correctOrder ?? (item.answer ?? "").components(separatedBy: "、")
            correct = expected == orderOptions
        case "explain":
            input = answer.trimmingCharacters(in: .whitespacesAndNewlines)
            let required = item.requiredKeywords ?? []
            let normalized = normalize(input)
            correct = !required.isEmpty && required.allSatisfy { normalized.contains(normalize($0)) }
        default:
            input = answer.trimmingCharacters(in: .whitespacesAndNewlines)
            let accepted = (item.answer ?? "").components(separatedBy: CharacterSet(charactersIn: "、/|／"))
            correct = accepted.contains { normalize($0) == normalize(input) }
        }
        isSaving = true
        defer { isSaving = false }
        do {
            try await SupabaseService.shared.saveAnswer(question: item, userAnswer: input, isCorrect: correct)
            checked = true
            resultText = correct ? "正解！" : "不正解"
            await session.refresh()
        } catch {
            resultText = "保存エラー：\(error.localizedDescription)"
        }
    }

    private func normalize(_ value: String) -> String {
        value.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: .current)
            .replacingOccurrences(of: " ", with: "")
            .replacingOccurrences(of: "　", with: "")
            .trimmingCharacters(in: .punctuationCharacters)
    }
}

private struct WeakItem: Identifiable {
    let question: StudyQuestion
    let progress: NativeQuestionProgress
    var id: String { question.id }
}

private struct WeakScreen: View {
    @EnvironmentObject private var session: AppSession
    private var weakItems: [WeakItem] {
        session.progress.compactMap { progress in
            guard progress.weaknessScore > 0 || progress.manualReview,
                  let question = session.questions.first(where: { $0.cloudID == progress.questionID }) else { return nil }
            return WeakItem(question: question, progress: progress)
        }
        .sorted { $0.progress.weaknessScore > $1.progress.weaknessScore }
    }
    var body: some View {
        List {
            if weakItems.isEmpty {
                EmptyStateView(title: "復習が必要な問題はありません", symbol: "checkmark.seal",
                               detail: "間違えた問題や復習指定した問題がここに表示されます。")
            } else {
                ForEach(weakItems) { item in
                    VStack(alignment: .leading, spacing: 6) {
                        Text(item.question.question).font(.body)
                        HStack {
                            Text(item.question.category)
                            Text("苦手度 \(Int(item.progress.weaknessScore))")
                            Text("不正解 \(item.progress.wrongCount)回")
                        }
                        .font(.caption).foregroundStyle(.secondary)
                    }
                }
            }
        }
        .navigationTitle("苦手問題")
        .refreshable { await session.refresh() }
    }
}

private struct ChatBubble: Identifiable {
    let id = UUID()
    let role: String
    let content: String
}

private struct NativeChatScreen: View {
    @State private var message = ""
    @State private var messages: [ChatBubble] = []
    @State private var isSending = false
    @State private var loadError: String?
    @FocusState private var inputFocused: Bool

    var body: some View {
        VStack(spacing: 0) {
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 12) {
                        ForEach(messages) { item in
                            HStack {
                                if item.role == "assistant" {
                                    Text(item.content)
                                        .padding(12)
                                        .background(.thinMaterial, in: RoundedRectangle(cornerRadius: 16))
                                    Spacer(minLength: 36)
                                } else {
                                    Spacer(minLength: 36)
                                    Text(item.content)
                                        .foregroundStyle(.white)
                                        .padding(12)
                                        .background(Color.green, in: RoundedRectangle(cornerRadius: 16))
                                }
                            }
                            .id(item.id)
                        }
                        if isSending {
                            HStack { ProgressView("考えています…"); Spacer() }
                                .padding(.vertical, 8)
                        }
                        if let loadError {
                            Text(loadError).font(.caption).foregroundStyle(.secondary)
                        }
                    }.padding()
                }
                .onChange(of: messages.count) { _ in
                    if let last = messages.last { withAnimation(.easeOut(duration: 0.2)) { proxy.scrollTo(last.id, anchor: .bottom) } }
                }
            }
            Divider()
            HStack(alignment: .bottom, spacing: 10) {
                TextField("StudyAIに質問する…", text: $message, axis: .vertical)
                    .lineLimit(1...5)
                    .textFieldStyle(.roundedBorder)
                    .focused($inputFocused)
                Button { Task { await sendMessage() } } label: {
                    Image(systemName: "arrow.up.circle.fill").font(.system(size: 30))
                }
                .disabled(message.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || isSending)
            }
            .padding()
            .background(.bar)
        }
        .navigationTitle("AIチャット")
        .navigationBarTitleDisplayMode(.inline)
        .task { await loadHistory() }
    }

    @MainActor
    private func loadHistory() async {
        do {
            let history = try await SupabaseService.shared.loadChatHistory()
            messages = history.map { ChatBubble(role: $0.role, content: $0.content) }
        } catch { loadError = error.localizedDescription }
    }

    @MainActor
    private func sendMessage() async {
        let prompt = message.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !prompt.isEmpty, !isSending else { return }
        message = ""
        inputFocused = false
        messages.append(ChatBubble(role: "user", content: prompt))
        isSending = true
        defer { isSending = false }
        do {
            let context = messages.suffix(13).dropLast().map {
                ["role": $0.role, "content": $0.content]
            }
            let answer = try await SupabaseService.shared.askAssistant(prompt, conversation: Array(context))
            messages.append(ChatBubble(role: "assistant", content: answer))
            try await SupabaseService.shared.saveChatExchange(userMessage: prompt, assistantMessage: answer)
            loadError = nil
        } catch {
            messages.append(ChatBubble(role: "assistant", content: "回答を取得できませんでした。\n\(error.localizedDescription)"))
        }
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
    @State private var createAccount = true
    @State private var isSubmitting = false
    @State private var notice: String?
    @FocusState private var focusedField: Field?

    private enum Field { case email, password }

    private let green = Color(red: 37 / 255, green: 166 / 255, blue: 90 / 255)
    private let ink = Color(red: 38 / 255, green: 59 / 255, blue: 45 / 255)

    var body: some View {
        NavigationStack {
            ZStack {
                Color(red: 240 / 255, green: 249 / 255, blue: 241 / 255)
                    .ignoresSafeArea()

                ScrollView {
                    VStack(spacing: 0) {
                        VStack(spacing: 8) {
                            Image(systemName: "brain.head.profile")
                                .font(.system(size: 42, weight: .semibold))
                                .foregroundStyle(green)
                                .padding(.bottom, 2)
                            Text("StudyAI")
                                .font(.system(size: 32, weight: .bold, design: .rounded))
                                .foregroundStyle(green)
                            Text(createAccount ? "新規登録" : "ログイン")
                                .font(.title2.bold())
                                .foregroundStyle(ink)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.bottom, 28)

                        VStack(alignment: .leading, spacing: 13) {
                            Text("メールアドレス")
                                .font(.system(size: 14, weight: .bold))
                                .foregroundStyle(Color(red: 64 / 255, green: 84 / 255, blue: 72 / 255))
                            TextField("example@email.com", text: $email)
                                .textContentType(.emailAddress)
                                .keyboardType(.emailAddress)
                                .textInputAutocapitalization(.never)
                                .autocorrectionDisabled()
                                .textFieldStyle(.plain)
                                .foregroundColor(Color(red: 38 / 255, green: 59 / 255, blue: 45 / 255))
                                .tint(Color(red: 37 / 255, green: 166 / 255, blue: 90 / 255))
                                .padding(14)
                                .background(.white, in: RoundedRectangle(cornerRadius: 12))
                                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(red: 220 / 255, green: 233 / 255, blue: 223 / 255), lineWidth: 1))
                                .focused($focusedField, equals: .email)
                                .submitLabel(.next)
                                .onSubmit { focusedField = .password }

                            Text("パスワード")
                                .font(.system(size: 14, weight: .bold))
                                .foregroundStyle(Color(red: 64 / 255, green: 84 / 255, blue: 72 / 255))
                                .padding(.top, 3)
                            SecureField("パスワード", text: $password)
                                .textContentType(createAccount ? .newPassword : .password)
                                .textFieldStyle(.plain)
                                .foregroundColor(Color(red: 38 / 255, green: 59 / 255, blue: 45 / 255))
                                .tint(Color(red: 37 / 255, green: 166 / 255, blue: 90 / 255))
                                .padding(14)
                                .background(.white, in: RoundedRectangle(cornerRadius: 12))
                                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(red: 220 / 255, green: 233 / 255, blue: 223 / 255), lineWidth: 1))
                                .focused($focusedField, equals: .password)
                                .submitLabel(.go)
                                .onSubmit { submit() }

                            Button(action: submit) {
                                HStack {
                                    Spacer()
                                    if isSubmitting { ProgressView().tint(.white) }
                                    Text(isSubmitting ? "処理中..." : createAccount ? "アカウントを作成" : "ログイン")
                                        .font(.system(size: 16, weight: .bold))
                                    Spacer()
                                }
                                .foregroundStyle(.white)
                                .padding(.vertical, 15)
                                .background(green, in: RoundedRectangle(cornerRadius: 12))
                            }
                            .disabled(email.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || password.isEmpty || isSubmitting)
                            .padding(.top, 8)

                            if let error = session.errorMessage {
                                Text(error)
                                    .font(.footnote)
                                    .foregroundStyle(.red)
                                    .frame(maxWidth: .infinity, alignment: .center)
                                    .textSelection(.enabled)
                            }
                            if let notice {
                                Text(notice)
                                    .font(.footnote)
                                    .foregroundStyle(green)
                                    .frame(maxWidth: .infinity, alignment: .center)
                            }

                            Text(createAccount ? "すでにアカウントを持っている？" : "アカウントを持っていない？")
                                .font(.system(size: 14))
                                .foregroundStyle(Color(red: 100 / 255, green: 117 / 255, blue: 106 / 255))
                                .frame(maxWidth: .infinity)
                                .padding(.top, 9)

                            Button {
                                createAccount.toggle()
                                notice = nil
                                session.errorMessage = nil
                            } label: {
                                Text(createAccount ? "ログインはこちら" : "新規登録はこちら")
                                    .font(.system(size: 16, weight: .bold))
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 14)
                                    .foregroundStyle(Color(red: 33 / 255, green: 140 / 255, blue: 75 / 255))
                                    .background(Color(red: 232 / 255, green: 246 / 255, blue: 236 / 255), in: RoundedRectangle(cornerRadius: 12))
                            }
                        }
                        .padding(.horizontal, 24)
                        .padding(.vertical, 30)
                        .background(.white, in: RoundedRectangle(cornerRadius: 24))
                        .shadow(color: Color(red: 35 / 255, green: 120 / 255, blue: 65 / 255).opacity(0.10), radius: 18, x: 0, y: 8)
                    }
                    .frame(maxWidth: 400)
                    .padding(24)
                    .frame(maxWidth: .infinity, minHeight: 0)
                    .padding(.vertical, 28)
                }
                .scrollDismissesKeyboard(.interactively)
            }
            .toolbar(.hidden, for: .navigationBar)
        }
    }

    private func submit() {
        guard !isSubmitting else { return }
        focusedField = nil
        notice = nil
        isSubmitting = true
        Task {
            if createAccount {
                await session.signUp(email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                                     password: password)
                if !session.isSignedIn && session.errorMessage == nil {
                    notice = "登録できたよ！確認メールをチェックしてね。"
                }
            } else {
                await session.signIn(email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                                     password: password)
            }
            isSubmitting = false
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
