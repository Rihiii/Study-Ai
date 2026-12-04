import SwiftUI
import Combine

@main
struct StudyAIApp: App {
    @StateObject private var session = AppSession()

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
            .preferredColorScheme(session.studyTheme == "dark" ? .dark : .light)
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
    @Published var studyTheme = "light"
    @Published var todayAnswered = 0
    @Published var todayCorrect = 0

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
        todayAnswered = 0
        todayCorrect = 0
        studyTheme = "light"
    }

    func setStudyTheme(_ theme: String) {
        studyTheme = theme == "dark" ? "dark" : "light"
        guard let userID = backend.currentUserID else { return }
        UserDefaults.standard.set(studyTheme, forKey: "study-theme-\(userID)")
    }

    private func loadThemeForCurrentUser() {
        guard let userID = backend.currentUserID else { studyTheme = "light"; return }
        studyTheme = UserDefaults.standard.string(forKey: "study-theme-\(userID)") == "dark" ? "dark" : "light"
    }

    var palette: StudyPalette {
        StudyPalette(isDark: studyTheme == "dark", isHost: isHostAccount)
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
            if let records = try? await backend.loadTodayStudyRecords() {
                todayAnswered = records.count
                todayCorrect = records.filter(\.isCorrect).count
            }
            errorMessage = nil
        } catch { errorMessage = error.localizedDescription }
    }

    func addQuestion(_ question: StudyQuestion) async throws {
        try await backend.saveQuestion(question)
        await refresh()
    }

    func updateDailyGoal(_ value: Int) async throws {
        let safeValue = min(10000, max(1, value))
        try await backend.saveDailyGoal(safeValue)
        dailyGoal = safeValue
    }

    func deleteQuestion(_ question: StudyQuestion) async throws {
        guard let id = question.cloudID else { return }
        try await backend.removeQuestion(cloudID: id)
        questions.removeAll { $0.cloudID == id }
    }
}

private struct StudyPalette {
    let isDark: Bool
    let isHost: Bool

    var background: Color {
        if isDark { return Color(red: 5/255, green: 6/255, blue: 7/255) }
        return isHost ? Color(red: 247/255, green: 243/255, blue: 255/255)
                      : Color(red: 243/255, green: 247/255, blue: 242/255)
    }
    var card: Color {
        isDark ? Color(red: 17/255, green: 20/255, blue: 22/255) : .white
    }
    var text: Color {
        if isDark { return Color(red: 241/255, green: 244/255, blue: 242/255) }
        return isHost ? Color(red: 53/255, green: 35/255, blue: 79/255)
                      : Color(red: 41/255, green: 71/255, blue: 56/255)
    }
    var secondary: Color {
        isDark ? Color(red: 158/255, green: 174/255, blue: 164/255)
               : Color(red: 123/255, green: 150/255, blue: 135/255)
    }
    var accent: Color {
        isHost ? Color(red: 109/255, green: 40/255, blue: 217/255)
               : Color(red: 38/255, green: 155/255, blue: 104/255)
    }
    var softAccent: Color {
        isDark ? accent.opacity(0.20)
               : (isHost ? Color(red: 240/255, green: 233/255, blue: 255/255)
                         : Color(red: 237/255, green: 246/255, blue: 239/255))
    }
    var border: Color {
        isDark ? Color(red: 45/255, green: 55/255, blue: 49/255)
               : (isHost ? Color(red: 232/255, green: 222/255, blue: 248/255)
                         : Color(red: 229/255, green: 238/255, blue: 231/255))
    }
    var headerBackground: Color {
        isDark ? Color(red: 5/255, green: 6/255, blue: 7/255)
               : (isHost ? Color(red: 251/255, green: 249/255, blue: 255/255) : .clear)
    }
    var heroStart: Color {
        isHost ? Color(red: 84/255, green: 37/255, blue: 143/255)
               : Color(red: 21/255, green: 93/255, blue: 66/255)
    }
    var heroEnd: Color {
        isHost ? Color(red: 135/255, green: 84/255, blue: 214/255)
               : Color(red: 35/255, green: 134/255, blue: 94/255)
    }
}

private struct NativeTabView: View {
    @EnvironmentObject private var session: AppSession
    @State private var selectedTab = "home"

    var body: some View {
        TabView(selection: $selectedTab) {
            NavigationStack {
                HomeScreen(onSelectTab: { selectedTab = $0 })
            }
            .tabItem { Label("ホーム", systemImage: "house.fill") }
            .tag("home")

            NavigationStack { QuestionsScreen() }
                .tabItem { Label("問題", systemImage: "books.vertical.fill") }
                .tag("list")

            NavigationStack { StudyScreen() }
                .tabItem { Label("暗記", systemImage: "brain.head.profile") }
                .tag("study")

            NavigationStack { WeakScreen() }
                .tabItem { Label("苦手", systemImage: "chart.bar.xaxis") }
                .tag("weak")

            NavigationStack { NativeChatScreen() }
                .tabItem { Label("AIチャット", systemImage: "sparkles") }
                .tag("ai")
        }
        .tint(session.palette.accent)
        // TabView標準のUITabBarを使用。独自カプセルやsafeAreaInsetで代用しない。
        // iOS 26ではシステム標準のLiquid Glassタブバー表示に任せる。
        .toolbarBackground(.automatic, for: .tabBar)
    }
}

private struct HomeScreen: View {
    @EnvironmentObject private var session: AppSession
    @State private var showingAccount = false
    let onSelectTab: (String) -> Void

    private let green = Color(red: 0.09, green: 0.36, blue: 0.25)
    private let softGreen = Color(red: 0.91, green: 0.96, blue: 0.92)

    private var weakCount: Int {
        session.progress.filter { $0.weaknessScore > 0 || $0.manualReview }.count
    }

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(spacing: 0) {
                header
                VStack(spacing: 14) {
                    welcomeCard
                    goalCard
                    statistics
                    menuSection
                    if session.isHostAccount {
                        Button {
                            // Host-only tools will be added to the account menu as their native screens are migrated.
                            showingAccount = true
                        } label: {
                            Label("ホストアカウント", systemImage: "crown.fill")
                                .font(.footnote.weight(.semibold))
                                .foregroundStyle(.purple)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(14)
                                .background(Color.purple.opacity(0.08), in: RoundedRectangle(cornerRadius: 16))
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 19)
                .padding(.bottom, 22)
            }
            .frame(maxWidth: 480)
            .frame(maxWidth: .infinity)
        }
        .background(Color(red: 0.95, green: 0.97, blue: 0.95))
        .toolbar(.hidden, for: .navigationBar)
        .sheet(isPresented: $showingAccount) {
            NavigationStack { AccountScreen() }
                .environmentObject(session)
        }
        .refreshable { await session.refresh() }
        .task { if session.questions.isEmpty { await session.refresh() } }
    }

    private var header: some View {
        HStack(spacing: 10) {
            ZStack {
                RoundedRectangle(cornerRadius: 13)
                    .fill(green)
                    .frame(width: 40, height: 40)
                Image(systemName: "brain.head.profile")
                    .font(.system(size: 22, weight: .semibold))
                    .foregroundStyle(.white)
            }
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 7) {
                    Text("Study AI")
                        .font(.system(size: 21, weight: .heavy, design: .rounded))
                        .foregroundStyle(green)
                    if session.isHostAccount {
                        Text("ホストアカウント")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundStyle(.purple)
                            .padding(.horizontal, 7)
                            .padding(.vertical, 4)
                            .background(Color.purple.opacity(0.10), in: Capsule())
                    }
                }
                Text("LEVEL UP!!")
                    .font(.system(size: 8, weight: .bold, design: .rounded))
                    .tracking(1.1)
                    .foregroundStyle(Color(red: 0.48, green: 0.59, blue: 0.52))
            }
            Spacer()
            Button { showingAccount = true } label: {
                Image(systemName: "person.crop.circle.fill")
                    .font(.system(size: 23))
                    .foregroundStyle(green)
                    .frame(width: 40, height: 40)
                    .background(.white, in: RoundedRectangle(cornerRadius: 13))
            }
            .buttonStyle(.plain)
            .accessibilityLabel("マイページ")
        }
        .padding(.horizontal, 22)
        .frame(height: 72)
    }

    private var welcomeCard: some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 7) {
                Text("WELCOME STUDENT!!")
                    .font(.system(size: 9, weight: .heavy))
                    .tracking(1.5)
                    .foregroundStyle(Color(red: 0.77, green: 0.92, blue: 0.83))
                Text("今日も一歩ずつ、\\n学習を進めよう。")
                    .font(.system(size: 20, weight: .heavy))
                    .lineSpacing(4)
                    .foregroundStyle(.white)
                Text("自分のペースで大丈夫！いや、甘えんな")
                    .font(.system(size: 10, weight: .medium))
                    .foregroundStyle(Color.white.opacity(0.84))
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
            Text("🌱")
                .font(.system(size: 58))
                .shadow(color: .black.opacity(0.18), radius: 7, y: 4)
        }
        .padding(21)
        .frame(maxWidth: .infinity, minHeight: 153, alignment: .leading)
        .background(
            LinearGradient(colors: [green, Color(red: 0.14, green: 0.53, blue: 0.37)],
                           startPoint: .topLeading, endPoint: .bottomTrailing),
            in: RoundedRectangle(cornerRadius: 23)
        )
    }

    private var goalCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 3) {
                    Text("YOUR PROGRESS")
                        .font(.system(size: 8, weight: .heavy))
                        .tracking(1.5)
                        .foregroundStyle(Color(red: 0.51, green: 0.63, blue: 0.56))
                    Text("今日の学習目標")
                        .font(.system(size: 16, weight: .heavy))
                        .foregroundStyle(Color(red: 0.15, green: 0.28, blue: 0.21))
                }
                Spacer()
                Text("目標 \(session.dailyGoal)問")
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(Color(red: 0.22, green: 0.49, blue: 0.35))
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(softGreen, in: Capsule())
            }
            Text("今日の学習を始めてみよう！")
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(Color(red: 0.48, green: 0.59, blue: 0.52))
            GeometryReader { proxy in
                Capsule().fill(Color(red: 0.91, green: 0.94, blue: 0.91))
                    .overlay(alignment: .leading) {
                        Capsule().fill(LinearGradient(colors: [Color(red: 0.28, green: 0.66, blue: 0.46), green],
                                                      startPoint: .leading, endPoint: .trailing))
                            .frame(width: 0)
                    }
            }
            .frame(height: 8)
        }
        .padding(18)
        .background(.white, in: RoundedRectangle(cornerRadius: 20))
        .shadow(color: green.opacity(0.06), radius: 12, y: 3)
    }

    private var statistics: some View {
        HStack(spacing: 11) {
            statisticCard(icon: "books.vertical.fill", title: "登録した問題", value: "\(session.questions.count)", unit: "問", tint: Color(red: 0.91, green: 0.96, blue: 0.92))
            statisticCard(icon: "target", title: "苦手登録", value: "\(weakCount)", unit: "問", tint: Color(red: 1.0, green: 0.95, blue: 0.87))
        }
    }

    private func statisticCard(icon: String, title: String, value: String, unit: String, tint: Color) -> some View {
        HStack(spacing: 9) {
            Image(systemName: icon)
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(green)
                .frame(width: 37, height: 37)
                .background(tint, in: RoundedRectangle(cornerRadius: 12))
            VStack(alignment: .leading, spacing: 3) {
                Text(title).font(.system(size: 9)).foregroundStyle(.secondary)
                HStack(alignment: .firstTextBaseline, spacing: 2) {
                    Text(value).font(.system(size: 20, weight: .heavy)).foregroundStyle(green)
                    Text(unit).font(.system(size: 10, weight: .medium)).foregroundStyle(.secondary)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(12)
        .frame(maxWidth: .infinity, minHeight: 76)
        .background(.white, in: RoundedRectangle(cornerRadius: 18))
        .shadow(color: green.opacity(0.05), radius: 10, y: 3)
    }

    private var menuSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 3) {
                    Text("LEARNING MENU")
                        .font(.system(size: 8, weight: .heavy))
                        .tracking(1.5)
                        .foregroundStyle(Color(red: 0.51, green: 0.63, blue: 0.56))
                    Text("学習メニュー")
                        .font(.system(size: 16, weight: .heavy))
                        .foregroundStyle(Color(red: 0.15, green: 0.28, blue: 0.21))
                }
                Spacer()
                Text("何から始める？")
                    .font(.system(size: 10, weight: .medium))
                    .foregroundStyle(.secondary)
            }
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 11) {
                homeMenuTile(icon: "pencil", title: "問題を登録", detail: "自分の問題を追加する", tint: Color(red: 0.91, green: 0.96, blue: 0.92)) { onSelectTab("list") }
                homeMenuTile(icon: "doc.on.doc", title: "まとめて登録", detail: "複数の問題を一気に追加", tint: Color(red: 0.91, green: 0.94, blue: 1.0)) { onSelectTab("list") }
                homeMenuTile(icon: "brain.head.profile", title: "暗記する", detail: "登録した問題を解く", tint: Color(red: 1.0, green: 0.95, blue: 0.87)) { onSelectTab("study") }
                homeMenuTile(icon: "book.closed.fill", title: "問題一覧", detail: "登録した問題を確認", tint: Color(red: 0.91, green: 0.94, blue: 1.0)) { onSelectTab("list") }
                homeMenuTile(icon: "chart.bar.fill", title: "苦手分野", detail: "間違えた問題を復習する", tint: Color(red: 0.95, green: 0.92, blue: 1.0)) { onSelectTab("weak") }
                homeMenuTile(icon: "sparkles", title: "AIチャット", detail: "分からないことを質問", tint: Color(red: 0.95, green: 0.92, blue: 1.0)) { onSelectTab("ai") }
            }
        }
        .padding(.top, 7)
    }

    private func homeMenuTile(icon: String, title: String, detail: String, tint: Color, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 6) {
                Image(systemName: icon)
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(green)
                    .frame(width: 34, height: 34)
                    .background(tint, in: RoundedRectangle(cornerRadius: 11))
                Text(title).font(.system(size: 12, weight: .heavy)).foregroundStyle(Color(red: 0.16, green: 0.28, blue: 0.21))
                Text(detail).font(.system(size: 9, weight: .medium)).foregroundStyle(.secondary).lineLimit(2)
            }
            .frame(maxWidth: .infinity, minHeight: 112, alignment: .leading)
            .padding(13)
            .background(.white, in: RoundedRectangle(cornerRadius: 18))
            .overlay(alignment: .topTrailing) {
                Image(systemName: "chevron.right")
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(Color.gray.opacity(0.55))
                    .padding(13)
            }
            .shadow(color: green.opacity(0.05), radius: 10, y: 3)
        }
        .buttonStyle(.plain)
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
                .padding(14)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(.white, in: RoundedRectangle(cornerRadius: 16))
                .listRowSeparator(.hidden)
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets(top: 6, leading: 18, bottom: 6, trailing: 18))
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
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .background(Color(red: 0.95, green: 0.97, blue: 0.95))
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
        .scrollContentBackground(.hidden)
        .background(Color(red: 0.95, green: 0.97, blue: 0.95))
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
        .scrollContentBackground(.hidden)
        .background(Color(red: 0.95, green: 0.97, blue: 0.95))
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
        .scrollContentBackground(.hidden)
        .background(Color(red: 0.95, green: 0.97, blue: 0.95))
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
                    .padding(14)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(.white, in: RoundedRectangle(cornerRadius: 16))
                    .listRowSeparator(.hidden)
                    .listRowBackground(Color.clear)
                    .listRowInsets(EdgeInsets(top: 6, leading: 18, bottom: 6, trailing: 18))
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .background(Color(red: 0.95, green: 0.97, blue: 0.95))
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
                                        .foregroundStyle(.white)
                                        .padding(12)
                                        .background(Color(red: 0.10, green: 0.10, blue: 0.11), in: RoundedRectangle(cornerRadius: 16))
                                    Spacer(minLength: 36)
                                } else {
                                    Spacer(minLength: 36)
                                    Text(item.content)
                                        .foregroundStyle(.white)
                                        .padding(12)
                                        .background(Color(red: 0.10, green: 0.43, blue: 0.29), in: RoundedRectangle(cornerRadius: 16))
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
            Divider().overlay(Color.white.opacity(0.12))
            HStack(alignment: .bottom, spacing: 10) {
                TextField("StudyAIに質問する…", text: $message, axis: .vertical)
                    .lineLimit(1...5)
                    .textFieldStyle(.roundedBorder)
                    .tint(.green)
                    .focused($inputFocused)
                Button { Task { await sendMessage() } } label: {
                    Image(systemName: "arrow.up.circle.fill").font(.system(size: 30))
                }
                .disabled(message.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || isSending)
            }
            .padding()
            .background(Color(red: 0.07, green: 0.07, blue: 0.08))
        }
        .background(Color.black)
        .toolbarBackground(Color.black, for: .navigationBar)
        .toolbarColorScheme(.dark, for: .navigationBar)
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
            messages.append(ChatBubble(role: "assistant", content: "回答を取得できませんでした。\\n\(error.localizedDescription)"))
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
