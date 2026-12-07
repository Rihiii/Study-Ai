import SwiftUI
import Combine
import AVFoundation
import PhotosUI
import UniformTypeIdentifiers
import PDFKit
import Vision
import UIKit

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
    @Published var weakOnlyMode = false
    @Published var aiReports: [NativeAIReport] = []
    @Published var isLoadingAIReports = false
    @Published var aiReportsError: String?
    @Published var geminiUsageSummary: NativeGeminiUsageSummary?
    @Published var isLoadingGeminiUsage = false
    @Published var geminiUsageError: String?
    @Published var improvementObservations: [NativeImprovementObservation] = []
    @Published var improvementProposals: [NativeImprovementProposal] = []
    @Published var isLoadingSelfImprovement = false
    @Published var selfImprovementError: String?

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
                loadThemeForCurrentUser()
                await refresh()
            }
        } else {
            loadThemeForCurrentUser()
        }
    }

    func signIn(email: String, password: String) async {
        do {
            try await backend.signIn(email: email, password: password)
            isHostAccount = email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == "23j116@kaetsuariake.ed.jp"
            isSignedIn = true
            loadThemeForCurrentUser()
            await refresh()
            errorMessage = nil
        } catch { errorMessage = error.localizedDescription }
    }

    func signUp(email: String, password: String) async {
        do {
            try await backend.signUp(email: email, password: password)
            isHostAccount = email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == "23j116@kaetsuariake.ed.jp"
            isSignedIn = backend.isSignedIn
            if isSignedIn { loadThemeForCurrentUser() }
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


    @MainActor
    func refreshSelfImprovement() async {
        guard isSignedIn, isHostAccount else { improvementObservations = []; improvementProposals = []; return }
        isLoadingSelfImprovement = true
        defer { isLoadingSelfImprovement = false }
        do {
            async let observations = backend.loadImprovementObservations()
            async let proposals = backend.loadImprovementProposals()
            improvementObservations = try await observations
            improvementProposals = try await proposals
            selfImprovementError = nil
        } catch {
            selfImprovementError = error.localizedDescription
        }
    }

    @MainActor
    func setImprovementProposalStatus(_ proposal: NativeImprovementProposal, status: String) async throws {
        try await backend.updateImprovementProposalStatus(id: proposal.id, status: status)
        await refreshSelfImprovement()
    }

    @MainActor
    func refreshGeminiUsage() async {
        guard isSignedIn, isHostAccount else { geminiUsageSummary = nil; return }
        isLoadingGeminiUsage = true
        defer { isLoadingGeminiUsage = false }
        do {
            geminiUsageSummary = try await backend.loadGeminiUsageSummary()
            geminiUsageError = nil
        } catch {
            geminiUsageError = error.localizedDescription
            if geminiUsageSummary == nil { geminiUsageSummary = nil }
        }
    }

    @MainActor
    func refreshAIReports() async {
        guard isSignedIn, isHostAccount else { aiReports = []; return }
        isLoadingAIReports = true
        defer { isLoadingAIReports = false }
        do {
            aiReports = try await backend.loadAIReports()
            aiReportsError = nil
        } catch {
            aiReportsError = error.localizedDescription
            aiReports = []
        }
    }

    @MainActor
    func setManualReview(for question: StudyQuestion, enabled: Bool) async throws {
        guard let questionID = question.cloudID else { throw StudyAIError.invalidResponse }
        let existing = progress.first { $0.questionID == questionID }
        try await backend.updateManualReview(questionID: questionID, enabled: enabled, current: existing)
        if let index = progress.firstIndex(where: { $0.questionID == questionID }) {
            let old = progress[index]
            progress[index] = NativeQuestionProgress(questionID: old.questionID, wrongCount: old.wrongCount,
                weaknessScore: old.weaknessScore, consecutiveCorrect: old.consecutiveCorrect,
                mastered: old.mastered, manualReview: enabled)
        } else {
            progress.append(NativeQuestionProgress(questionID: questionID, wrongCount: 0,
                weaknessScore: 0, consecutiveCorrect: 0, mastered: false, manualReview: enabled))
        }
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

struct StudyPalette {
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
        // Study Calendarと同じく、SwiftUI標準TabViewだけでタブバーを構成する。
        // 独自オーバーレイ・safeAreaInset・二重のタブバーは追加しない。
        TabView(selection: $selectedTab) {
            NavigationStack {
                HomeScreen(onSelectTab: { selectedTab = $0 })
            }
            .tabItem {
                Label("ホーム", systemImage: "house.fill")
            }
            .tag("home")

            NavigationStack { QuestionsScreen() }
                .tabItem {
                    Label("問題", systemImage: "books.vertical.fill")
                }
                .tag("list")

            NavigationStack { StudyScreen() }
                .tabItem {
                    Label("暗記", systemImage: "brain.head.profile")
                }
                .tag("study")

            NavigationStack {
                WeakScreen(onSelectTab: { selectedTab = $0 })
            }
            .tabItem {
                Label("苦手", systemImage: "chart.bar.xaxis")
            }
            .tag("weak")

            NavigationStack {
                AccountScreen(onSelectTab: { selectedTab = $0 })
            }
            .tabItem {
                Label("マイページ", systemImage: "person.crop.circle.fill")
            }
            .tag("mypage")

            NavigationStack { NativeChatScreen() }
                .tabItem {
                    Label("AIチャット", systemImage: "sparkles")
                }
                .tag("ai")
        }
        // TabView自体をiPhoneの利用可能な画面領域いっぱいに固定する。
        // 背景だけをセーフエリアまで延長し、各画面の操作コンテンツは
        // SwiftUI標準のセーフエリア内に保つ（タブバーやヘッダーを重ねない）。
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(session.palette.background.ignoresSafeArea())

        // Study Calendarと同様、システム標準のタブバーを常時表示する。
        .toolbar(.visible, for: .tabBar)
        .tint(session.palette.accent)
    }
}

private struct HomeScreen: View {
    @EnvironmentObject private var session: AppSession
    @State private var showingRegister = false
    @State private var showingGenerator = false
    @State private var showingHostReports = false
    @State private var showingGeminiUsage = false
    @State private var showingSelfImprovement = false
    @State private var unavailableFeature: String?
    let onSelectTab: (String) -> Void

    private var palette: StudyPalette { session.palette }
    private var goalPercentage: Int {
        guard session.dailyGoal > 0 else { return 0 }
        return min(100, Int((Double(session.todayAnswered) / Double(session.dailyGoal) * 100).rounded()))
    }
    private var accuracy: Int {
        guard session.todayAnswered > 0 else { return 0 }
        return Int((Double(session.todayCorrect) / Double(session.todayAnswered) * 100).rounded())
    }

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(spacing: 0) {
                header
                VStack(spacing: 15) {
                    welcomeCard
                    goalCard
                    statistics
                    menuSection
                    if session.isHostAccount { hostToolsSection }
                    studyTipCard
                }
                .padding(.horizontal, 19)
                .padding(.bottom, 24)
            }
            .frame(maxWidth: 480)
            .frame(maxWidth: .infinity)
        }
        .background(palette.background.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
        .sheet(isPresented: $showingRegister) {
            NavigationStack { RegisterQuestionScreen() }
                .environmentObject(session)
        }
        .sheet(isPresented: $showingGenerator) {
            NavigationStack { GenerateQuestionsScreen() }
                .environmentObject(session)
        }
        .sheet(isPresented: $showingHostReports) {
            NavigationStack { NativeAIReportsScreen() }
                .environmentObject(session)
        }
        .sheet(isPresented: $showingGeminiUsage) {
            NavigationStack { NativeGeminiUsageScreen() }
                .environmentObject(session)
        }
        .sheet(isPresented: $showingSelfImprovement) {
            NavigationStack { NativeSelfImprovementScreen() }
                .environmentObject(session)
        }
        .alert("ネイティブ版へ移植中", isPresented: Binding(
            get: { unavailableFeature != nil },
            set: { if !$0 { unavailableFeature = nil } }
        )) {
            Button("閉じる", role: .cancel) { unavailableFeature = nil }
        } message: {
            Text("\(unavailableFeature ?? "この機能")は、元のPWAと同じ機能になるように移植作業が必要です。")
        }
        .refreshable { await session.refresh() }
        .task { if session.questions.isEmpty { await session.refresh() } }
    }

    private var header: some View {
        HStack(spacing: 10) {
            Image("StudyAILogo")
                .resizable()
                .scaledToFit()
                .frame(width: 39, height: 39)
                .accessibilityLabel("StudyAI ロゴ")
            VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 7) {
                    Text("Study AI")
                        .font(.system(size: 21, weight: .heavy, design: .rounded))
                        .foregroundStyle(palette.isDark ? palette.text : palette.heroStart)
                    if session.isHostAccount {
                        Text("ホストアカウント")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundStyle(palette.accent)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(palette.softAccent, in: Capsule())
                    }
                }
                Text("LEVEL UP!!")
                    .font(.system(size: 8, weight: .bold, design: .rounded))
                    .tracking(1.1)
                    .foregroundStyle(palette.secondary)
            }
            Spacer()
            Button { onSelectTab("mypage") } label: {
                Image(systemName: "person.crop.circle.fill")
                    .font(.system(size: 23))
                    .foregroundStyle(palette.accent)
                    .frame(width: 39, height: 39)
                    .background(palette.card, in: RoundedRectangle(cornerRadius: 13))
            }
            .buttonStyle(.plain)
            .accessibilityLabel("マイページ")
        }
        .padding(.horizontal, 22)
        .frame(height: 72)
        .background(palette.headerBackground)
    }

    private var welcomeCard: some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 7) {
                Text("WELCOME STUDENT!!")
                    .font(.system(size: 9, weight: .heavy))
                    .tracking(1.6)
                    .foregroundStyle(Color.white.opacity(0.82))
                Text("今日も一歩ずつ、\n学習を進めよう。")
                    .font(.system(size: 20, weight: .heavy))
                    .lineSpacing(4)
                    .foregroundStyle(.white)
                Text("自分のペースで大丈夫！いや、甘えんな")
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(Color.white.opacity(0.86))
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
            Text("🌱")
                .font(.system(size: 63))
                .shadow(color: .black.opacity(0.18), radius: 7, y: 4)
        }
        .padding(21)
        .frame(maxWidth: .infinity, minHeight: 153, alignment: .leading)
        .background(
            LinearGradient(colors: [palette.heroStart, palette.heroEnd],
                           startPoint: .topLeading, endPoint: .bottomTrailing),
            in: RoundedRectangle(cornerRadius: 23)
        )
    }

    private var goalCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text("YOUR PROGRESS")
                        .font(.system(size: 8, weight: .heavy))
                        .tracking(1.5)
                        .foregroundStyle(palette.secondary)
                    Text("今日の学習目標")
                        .font(.system(size: 16, weight: .heavy))
                        .foregroundStyle(palette.text)
                }
                Spacer()
                Text("目標 \(session.dailyGoal)問")
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(palette.accent)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(palette.softAccent, in: Capsule())
            }
            HStack(alignment: .firstTextBaseline) {
                Text("\(session.todayAnswered)")
                    .font(.system(size: 25, weight: .heavy))
                    .foregroundStyle(palette.accent)
                Text("/ \(session.dailyGoal) 問")
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(palette.secondary)
                Spacer()
                Text("\(goalPercentage)%")
                    .font(.system(size: 13, weight: .heavy))
                    .foregroundStyle(palette.accent)
            }
            GeometryReader { proxy in
                ZStack(alignment: .leading) {
                    Capsule().fill(palette.border)
                    Capsule()
                        .fill(LinearGradient(colors: [palette.accent.opacity(0.65), palette.accent],
                                             startPoint: .leading, endPoint: .trailing))
                        .frame(width: proxy.size.width * CGFloat(goalPercentage) / 100)
                }
            }
            .frame(height: 8)
            Text(session.todayAnswered >= session.dailyGoal
                 ? "🎉 今日の目標達成！すばらしい！"
                 : session.todayAnswered == 0
                    ? "今日の学習を始めてみよう！"
                    : "いい調子！このまま続けよう ✨")
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(palette.secondary)
        }
        .padding(18)
        .background(palette.card, in: RoundedRectangle(cornerRadius: 20))
        .overlay(RoundedRectangle(cornerRadius: 20).stroke(palette.border.opacity(0.7), lineWidth: 0.7))
        .shadow(color: .black.opacity(palette.isDark ? 0.18 : 0.035), radius: 12, y: 3)
    }

    private var statistics: some View {
        HStack(spacing: 11) {
            statisticCard(icon: "books.vertical.fill", title: "登録した問題",
                          value: "\(session.questions.count)", unit: "問",
                          tint: palette.softAccent)
            statisticCard(icon: "target", title: "今日の正答率",
                          value: "\(accuracy)", unit: "%",
                          tint: palette.isDark ? palette.softAccent : Color(red: 1, green: 0.95, blue: 0.87))
        }
    }

    private func statisticCard(icon: String, title: String, value: String, unit: String, tint: Color) -> some View {
        HStack(spacing: 9) {
            Image(systemName: icon)
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(palette.accent)
                .frame(width: 37, height: 37)
                .background(tint, in: RoundedRectangle(cornerRadius: 12))
            VStack(alignment: .leading, spacing: 3) {
                Text(title).font(.system(size: 9)).foregroundStyle(palette.secondary)
                HStack(alignment: .firstTextBaseline, spacing: 2) {
                    Text(value).font(.system(size: 20, weight: .heavy)).foregroundStyle(palette.text)
                    Text(unit).font(.system(size: 10, weight: .medium)).foregroundStyle(palette.secondary)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(12)
        .frame(maxWidth: .infinity, minHeight: 76)
        .background(palette.card, in: RoundedRectangle(cornerRadius: 18))
        .overlay(RoundedRectangle(cornerRadius: 18).stroke(palette.border.opacity(0.7), lineWidth: 0.7))
        .shadow(color: .black.opacity(palette.isDark ? 0.16 : 0.03), radius: 10, y: 3)
    }

    private var studyTipCard: some View {
        HStack(alignment: .top, spacing: 12) {
            Text("💡").font(.system(size: 23))
            VStack(alignment: .leading, spacing: 5) {
                Text("STUDY TIP").font(.system(size: 10, weight: .heavy)).tracking(1.3).foregroundStyle(palette.accent)
                Text("毎日少しずつ続けることが、理解への近道！")
                    .font(.system(size: 12)).foregroundStyle(palette.secondary)
            }
            Spacer(minLength: 0)
        }
        .padding(15).frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.card, in: RoundedRectangle(cornerRadius: 15))
        .overlay(RoundedRectangle(cornerRadius: 15).stroke(palette.border, lineWidth: 0.8))
        .padding(.top, 2)
    }

    private var menuSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text("LEARNING MENU")
                        .font(.system(size: 8, weight: .heavy))
                        .tracking(1.5)
                        .foregroundStyle(palette.secondary)
                    Text("学習メニュー")
                        .font(.system(size: 16, weight: .heavy))
                        .foregroundStyle(palette.text)
                }
                Spacer()
                Text("何から始める？")
                    .font(.system(size: 10, weight: .medium))
                    .foregroundStyle(palette.secondary)
            }
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 11) {
                homeMenuTile(icon: "pencil", title: "問題を登録", detail: "自分の問題を追加する", tint: palette.softAccent) { showingRegister = true }
                homeMenuTile(icon: "doc.on.doc", title: "まとめて登録", detail: "複数の問題を一気に追加", tint: palette.softAccent) { unavailableFeature = "まとめて登録" }
                homeMenuTile(icon: "brain.head.profile", title: "暗記する", detail: "登録した問題を解く", tint: palette.softAccent) { onSelectTab("study") }
                homeMenuTile(icon: "book.closed.fill", title: "問題一覧", detail: "登録した問題を確認", tint: palette.softAccent) { onSelectTab("list") }
                homeMenuTile(icon: "chart.bar.fill", title: "苦手分野", detail: "間違えた問題を復習する", tint: palette.softAccent) { onSelectTab("weak") }
                homeMenuTile(icon: "books.vertical.fill", title: "テンプレ問題", detail: "収録された問題を追加する", tint: palette.softAccent) { unavailableFeature = "テンプレ問題" }
                homeMenuTile(icon: "sparkles", title: "StudyAIに問題を作ってもらう", detail: "AIで新しい問題を生成", tint: palette.softAccent) { showingGenerator = true }
                homeMenuTile(icon: "bubble.left.and.bubble.right.fill", title: "AIアシスタント", detail: "AIに質問・相談する", tint: palette.softAccent) { onSelectTab("ai") }
            }
        }
        .padding(.top, 7)
    }

    private var hostToolsSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 7) {
                Image(systemName: "crown.fill").foregroundStyle(palette.accent)
                VStack(alignment: .leading, spacing: 3) {
                    Text("HOST TOOLS").font(.system(size: 8, weight: .heavy)).tracking(1.5).foregroundStyle(palette.secondary)
                    Text("ホスト専用機能").font(.system(size: 16, weight: .heavy)).foregroundStyle(palette.text)
                }
                Spacer()
                Text("管理者").font(.system(size: 10, weight: .bold)).foregroundStyle(palette.accent)
                    .padding(.horizontal, 9).padding(.vertical, 5).background(palette.softAccent, in: Capsule())
            }
            homeMenuTile(icon: "sparkles.rectangle.stack.fill", title: "AI報告", detail: "AIが対応できなかったフレーズを確認", tint: palette.softAccent) {
                showingHostReports = true
                Task { await session.refreshAIReports() }
            }
            homeMenuTile(icon: "chart.bar.fill", title: "AI API管理", detail: "使用回数・残量・エラーを確認", tint: palette.softAccent) {
                showingGeminiUsage = true
                Task { await session.refreshGeminiUsage() }
            }
            homeMenuTile(icon: "leaf.fill", title: "自己改善分析", detail: "AIの弱点を分析して改善案を確認", tint: palette.softAccent) {
                showingSelfImprovement = true
                Task { await session.refreshSelfImprovement() }
            }
        }
        .padding(.top, 12)
    }

    private func homeMenuTile(icon: String, title: String, detail: String, tint: Color, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 6) {
                Image(systemName: icon)
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(palette.accent)
                    .frame(width: 34, height: 34)
                    .background(tint, in: RoundedRectangle(cornerRadius: 11))
                Text(title)
                    .font(.system(size: 12, weight: .heavy))
                    .foregroundStyle(palette.text)
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
                Text(detail)
                    .font(.system(size: 9, weight: .medium))
                    .foregroundStyle(palette.secondary)
                    .lineLimit(2)
            }
            .frame(maxWidth: .infinity, minHeight: 112, alignment: .leading)
            .padding(13)
            .background(palette.card, in: RoundedRectangle(cornerRadius: 18))
            .overlay(alignment: .topTrailing) {
                Image(systemName: "chevron.right")
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(palette.secondary.opacity(0.7))
                    .padding(13)
            }
            .overlay(RoundedRectangle(cornerRadius: 18).stroke(palette.border.opacity(0.7), lineWidth: 0.7))
            .shadow(color: .black.opacity(palette.isDark ? 0.16 : 0.025), radius: 10, y: 3)
        }
        .buttonStyle(.plain)
    }
}

private struct QuestionsScreen: View {
    @EnvironmentObject private var session: AppSession
    @State private var showingRegister = false
    @State private var showingGenerator = false
    @State private var searchText = ""
    @State private var selectedCategory = "すべて"
    @State private var selectedChapter = "すべて"
    @State private var expandedID: String?
    @State private var savingReviewIDs: Set<String> = []

    private var palette: StudyPalette { session.palette }
    private let categories = ["現代の国語", "言語文化", "英コミュ", "論評", "数1", "数A", "生物", "物理", "地理", "歴史", "情報"]

    private var availableChapters: [String] {
        Array(Set(session.questions.filter { selectedCategory == "すべて" || $0.category == selectedCategory }
            .compactMap { $0.chapter?.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty && $0 != "未分類" })).sorted()
    }

    private var filtered: [StudyQuestion] {
        session.questions.filter { item in
            let matchesCategory = selectedCategory == "すべて" || item.category == selectedCategory
            let matchesChapter = selectedChapter == "すべて" || item.chapter == selectedChapter
            let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines)
            let matchesSearch = query.isEmpty || item.question.localizedCaseInsensitiveContains(query) ||
                item.category.localizedCaseInsensitiveContains(query) || (item.chapter ?? "").localizedCaseInsensitiveContains(query)
            return matchesCategory && matchesChapter && matchesSearch
        }
    }

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 18) {
                HStack(spacing: 12) {
                    Text("📚").font(.system(size: 37))
                    VStack(alignment: .leading, spacing: 4) {
                        Text("MY QUESTION BOOK").font(.system(size: 9, weight: .heavy)).tracking(1.6).foregroundStyle(.white.opacity(0.82))
                        Text("登録した問題").font(.system(size: 20, weight: .heavy)).foregroundStyle(.white)
                        Text("自分だけの問題集を確認しよう！").font(.system(size: 12)).foregroundStyle(.white.opacity(0.9))
                    }
                    Spacer()
                    Text("\(session.questions.count)問")
                        .font(.system(size: 11, weight: .bold)).foregroundStyle(palette.accent)
                        .padding(.horizontal, 11).padding(.vertical, 7).background(.white, in: Capsule())
                }
                .padding(20).background(LinearGradient(colors: [palette.heroStart, palette.heroEnd], startPoint: .topLeading, endPoint: .bottomTrailing), in: RoundedRectangle(cornerRadius: 22))

                VStack(alignment: .leading, spacing: 11) {
                    Text("教科カテゴリー").font(.system(size: 14, weight: .bold)).foregroundStyle(palette.text)
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            categoryChip("すべて")
                            ForEach(categories, id: \.self) { category in categoryChip(category) }
                        }
                    }
                    Text("章").font(.system(size: 13, weight: .bold)).foregroundStyle(palette.text).padding(.top, 3)
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            categoryChip("すべて", isChapter: true)
                            ForEach(availableChapters, id: \.self) { chapter in categoryChip(chapter, isChapter: true) }
                        }
                    }
                    if availableChapters.isEmpty {
                        Text("この教科には章が登録されていない問題があります。")
                            .font(.system(size: 10)).foregroundStyle(palette.secondary)
                    }
                }
                .padding(15).background(palette.card, in: RoundedRectangle(cornerRadius: 17))
                .overlay(RoundedRectangle(cornerRadius: 17).stroke(palette.border, lineWidth: 0.8))

                HStack {
                    Text("問題リスト").font(.system(size: 17, weight: .heavy)).foregroundStyle(palette.text)
                    Spacer()
                    Text("\(filtered.count)問").font(.system(size: 12, weight: .semibold)).foregroundStyle(palette.secondary)
                }

                if session.isLoading {
                    ProgressView().frame(maxWidth: .infinity).padding(25)
                } else if filtered.isEmpty {
                    VStack(spacing: 10) {
                        Text("📚").font(.system(size: 36))
                        Text("問題がありません").font(.system(size: 16, weight: .bold)).foregroundStyle(palette.text)
                        Text("カテゴリーや章を変更するか、右上の＋から問題を登録できます。")
                            .font(.system(size: 12)).foregroundStyle(palette.secondary).multilineTextAlignment(.center)
                    }
                    .frame(maxWidth: .infinity).padding(28).background(palette.card, in: RoundedRectangle(cornerRadius: 17))
                } else {
                    LazyVStack(spacing: 12) {
                        ForEach(filtered) { item in questionCard(item) }
                    }
                }
            }
            .padding(.horizontal, 18).padding(.top, 14).padding(.bottom, 28)
            .frame(maxWidth: 480).frame(maxWidth: .infinity)
        }
        .background(palette.background.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
        .safeAreaInset(edge: .top, spacing: 0) {
            HStack {
                Text("問題一覧").font(.system(size: 17, weight: .heavy)).foregroundStyle(palette.text)
                Spacer()
                Button { showingGenerator = true } label: { Image(systemName: "sparkles").font(.system(size: 16, weight: .semibold)) }
                Button { showingRegister = true } label: { Image(systemName: "plus").font(.system(size: 17, weight: .bold)) }
            }
            .foregroundStyle(palette.accent).padding(.horizontal, 20).frame(height: 46)
            .background(palette.background.opacity(0.96))
        }
        .searchable(text: $searchText, prompt: "問題・教科・章を検索")
        .sheet(isPresented: $showingRegister) { NavigationStack { RegisterQuestionScreen() }.environmentObject(session) }
        .sheet(isPresented: $showingGenerator) { NavigationStack { GenerateQuestionsScreen() }.environmentObject(session) }
        .refreshable { await session.refresh() }
    }

    private func categoryChip(_ value: String, isChapter: Bool = false) -> some View {
        let selected = isChapter ? selectedChapter == value : selectedCategory == value
        return Button {
            if isChapter { selectedChapter = value }
            else { selectedCategory = value; selectedChapter = "すべて" }
        } label: {
            Text(value).font(.system(size: 11, weight: .semibold))
                .foregroundStyle(selected ? .white : palette.secondary)
                .padding(.horizontal, 14).padding(.vertical, 9)
                .background(selected ? palette.accent : palette.background, in: Capsule())
                .overlay(Capsule().stroke(selected ? palette.accent : palette.border, lineWidth: 0.8))
        }
        .buttonStyle(.plain)
    }

    private func questionCard(_ item: StudyQuestion) -> some View {
        let id = item.cloudID ?? item.id
        let progress = session.progress.first { $0.questionID == item.cloudID }
        let isExpanded = expandedID == id
        let isManual = progress?.manualReview ?? false
        let typeLabel: String = item.type == "single" ? "単一選択" : item.type == "multiple" ? "複数選択" : item.type == "ordering" ? "語群並べ替え" : item.type == "explain" ? "説明せよ問題" : "記述問題"
        let difficultyLabel = item.difficulty == "hard" ? "🔴 難しい" : item.difficulty == "easy" ? "🟢 簡単" : "🟡 普通"
        return VStack(spacing: 0) {
            HStack {
                Button {
                    guard let cloudID = item.cloudID, !savingReviewIDs.contains(id) else { return }
                    savingReviewIDs.insert(id)
                    Task {
                        defer { savingReviewIDs.remove(id) }
                        do { try await session.setManualReview(for: item, enabled: !isManual) }
                        catch { session.errorMessage = error.localizedDescription }
                    }
                } label: {
                    HStack(spacing: 8) {
                        Image(systemName: isManual ? "checkmark.square.fill" : "square")
                            .foregroundStyle(isManual ? palette.accent : palette.secondary)
                        Text(savingReviewIDs.contains(id) ? "保存中…" : isManual ? "⭐ 復習リストに登録済み" : "☆ 復習リストに追加")
                            .font(.system(size: 11, weight: .bold))
                            .foregroundStyle(isManual ? palette.accent : palette.secondary)
                    }
                    .padding(10).frame(maxWidth: .infinity, alignment: .leading)
                    .background(isManual ? palette.softAccent : palette.background, in: RoundedRectangle(cornerRadius: 10))
                }
                .buttonStyle(.plain).disabled(item.cloudID == nil || savingReviewIDs.contains(id))
            }
            .padding(.horizontal, 12).padding(.top, 10)

            Button { withAnimation(.easeInOut(duration: 0.2)) { expandedID = isExpanded ? nil : id } } label: {
                VStack(alignment: .leading, spacing: 10) {
                    HStack(spacing: 7) {
                        Text(item.category.isEmpty ? "未分類" : item.category)
                            .font(.system(size: 10, weight: .bold)).foregroundStyle(palette.accent)
                            .padding(.horizontal, 9).padding(.vertical, 5).background(palette.softAccent, in: RoundedRectangle(cornerRadius: 8))
                        Text(typeLabel).font(.system(size: 10)).foregroundStyle(palette.secondary)
                        Spacer()
                        Text(difficultyLabel).font(.system(size: 10)).foregroundStyle(palette.secondary)
                    }
                    if let chapter = item.chapter, !chapter.isEmpty {
                        Text("📖 " + chapter).font(.system(size: 11, weight: .bold)).foregroundStyle(palette.accent)
                    }
                    Text(item.question).font(.system(size: 14, weight: .bold)).foregroundStyle(palette.text)
                        .lineSpacing(5).lineLimit(isExpanded ? nil : 4).frame(maxWidth: .infinity, alignment: .leading)
                    Text(isExpanded ? "閉じる ▲" : "答えを見る ▼")
                        .font(.system(size: 11, weight: .bold)).foregroundStyle(palette.accent)
                }
                .padding(16)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            if isExpanded {
                VStack(alignment: .leading, spacing: 8) {
                    Text("正解").font(.system(size: 12, weight: .bold)).foregroundStyle(palette.accent)
                    Text(correctAnswer(for: item)).font(.system(size: 13, weight: .semibold)).foregroundStyle(palette.text)
                        .fixedSize(horizontal: false, vertical: true)
                    if let explanation = item.explanation, !explanation.isEmpty {
                        Text("解説").font(.system(size: 12, weight: .bold)).foregroundStyle(palette.accent).padding(.top, 5)
                        Text(explanation).font(.system(size: 12)).foregroundStyle(palette.secondary)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    if item.cloudID != nil {
                        Button(role: .destructive) {
                            Task { try? await session.deleteQuestion(item) }
                        } label: {
                            Label("この問題を削除", systemImage: "trash")
                                .font(.system(size: 12, weight: .bold)).frame(maxWidth: .infinity).padding(11)
                                .background(Color.red.opacity(0.08), in: RoundedRectangle(cornerRadius: 10))
                        }
                        .buttonStyle(.plain).padding(.top, 5)
                    }
                }
                .padding(16).frame(maxWidth: .infinity, alignment: .leading)
                .background(palette.isDark ? palette.background : Color(red: 0.98, green: 1, blue: 0.985))
                .overlay(alignment: .top) { Rectangle().fill(palette.border).frame(height: 0.7) }
            }
        }
        .background(palette.card, in: RoundedRectangle(cornerRadius: 17))
        .clipShape(RoundedRectangle(cornerRadius: 17))
        .overlay(RoundedRectangle(cornerRadius: 17).stroke(palette.border, lineWidth: 0.8))
        .shadow(color: .black.opacity(palette.isDark ? 0.12 : 0.035), radius: 8, y: 3)
    }

    private func correctAnswer(for item: StudyQuestion) -> String {
        if item.type == "ordering" { return (item.correctOrder ?? item.answer?.components(separatedBy: "、") ?? []).joined(separator: " → ") }
        if item.type == "single" || item.type == "multiple" {
            return (item.correctAnswers ?? []).sorted().compactMap { item.options?[$0] }.joined(separator: "、")
        }
        return item.answer ?? "解答が登録されていません"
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
    private var palette: StudyPalette { session.palette }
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
        .background(palette.background)
        .tint(palette.accent)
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
    private var palette: StudyPalette { session.palette }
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
        .background(palette.background)
        .tint(palette.accent)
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
    @State private var questionCount = 10
    @State private var category = "すべて"
    @State private var chapter = "すべて"
    @State private var format = "all"
    @State private var difficulty = "all"
    @State private var sessionQuestions: [StudyQuestion] = []
    @State private var currentIndex = 0
    @State private var answer = ""
    @State private var selectedOptions: Set<Int> = []
    @State private var orderOptions: [String] = []
    @State private var checked = false
    @State private var isCorrect = false
    @State private var resultText: String?
    @State private var isSaving = false
    @State private var correctCount = 0

    private var palette: StudyPalette { session.palette }
    private let questionCounts = [5, 10, 20, 30, 50, 100, 150, 200, 250, 300]

    private var categories: [String] {
        Array(Set(session.questions.map { $0.category.isEmpty ? "未分類" : $0.category })).sorted()
    }

    private var chapters: [String] {
        Array(Set(session.questions
            .filter { category == "すべて" || $0.category == category }
            .compactMap { $0.chapter?.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty && $0 != "未分類" })).sorted()
    }

    private var availableQuestions: [StudyQuestion] {
        session.questions.filter { item in
            let itemType = item.type.isEmpty ? "written" : item.type
            let categoryMatches = category == "すべて" || item.category == category
            let chapterMatches = chapter == "すべて" || (item.chapter ?? "") == chapter
            let formatMatches: Bool
            switch format {
            case "written": formatMatches = itemType == "written"
            case "explain": formatMatches = itemType == "explain"
            case "choice": formatMatches = itemType == "single" || itemType == "multiple"
            case "ordering": formatMatches = itemType == "ordering"
            default: formatMatches = true
            }
            let difficultyMatches = difficulty == "all" || (item.difficulty.isEmpty ? "normal" : item.difficulty) == difficulty
            let weakMatches = !session.weakOnlyMode || session.progress.contains {
                $0.questionID == item.cloudID && ($0.weaknessScore > 0 || $0.manualReview)
            }
            return categoryMatches && chapterMatches && formatMatches && difficultyMatches && weakMatches
        }
    }

    private var currentQuestion: StudyQuestion? {
        sessionQuestions.indices.contains(currentIndex) ? sessionQuestions[currentIndex] : nil
    }

    var body: some View {
        Group {
            if session.questions.isEmpty {
                ScrollView {
                    VStack(spacing: 14) {
                        Image(systemName: "books.vertical")
                            .font(.system(size: 42))
                            .foregroundStyle(palette.accent)
                        Text("まだ問題がありません")
                            .font(.title3.bold()).foregroundStyle(palette.text)
                        Text("問題を登録すると、ここから出題条件を選んで学習できます。")
                            .font(.subheadline).foregroundStyle(palette.secondary)
                            .multilineTextAlignment(.center)
                    }
                    .frame(maxWidth: .infinity).padding(40)
                }
            } else if sessionQuestions.isEmpty {
                settingsView
            } else if currentIndex >= sessionQuestions.count {
                completionView
            } else {
                questionView
            }
        }
        .background(palette.background.ignoresSafeArea())
        .navigationTitle("暗記モード")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if !sessionQuestions.isEmpty && currentIndex < sessionQuestions.count {
                ToolbarItem(placement: .topBarLeading) {
                    Button("設定") { returnToSettings() }
                }
            }
        }
        .task { if session.questions.isEmpty { await session.refresh() } }
        .onChange(of: session.weakOnlyMode) { _, _ in returnToSettings() }
    }

    private var settingsView: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 16) {
                VStack(alignment: .leading, spacing: 7) {
                    Text("STUDY SETTINGS")
                        .font(.system(size: 10, weight: .heavy)).tracking(1.5)
                        .foregroundStyle(palette.secondary)
                    Text("今日の暗記メニュー")
                        .font(.system(size: 24, weight: .bold)).foregroundStyle(palette.text)
                    Text("自分に合った学習内容を選ぼう！")
                        .font(.subheadline).foregroundStyle(palette.secondary)
                }
                .padding(.bottom, 2)

                if session.weakOnlyMode {
                    HStack(spacing: 10) {
                        Image(systemName: "exclamationmark.circle.fill").foregroundStyle(palette.accent)
                        Text("苦手問題だけを出題します").font(.system(size: 12, weight: .bold)).foregroundStyle(palette.text)
                        Spacer()
                        Button("解除") { session.weakOnlyMode = false }
                            .font(.system(size: 12, weight: .bold)).foregroundStyle(palette.accent)
                    }
                    .padding(13).background(palette.softAccent, in: RoundedRectangle(cornerRadius: 13))
                }

                settingsCard(title: "📚 何問解く？") {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 9) {
                        ForEach(questionCounts, id: \.self) { count in
                            Button {
                                questionCount = count
                            } label: {
                                Text("\(count)問")
                                    .font(.system(size: 14, weight: .bold))
                                    .foregroundStyle(questionCount == count ? .white : palette.text)
                                    .frame(maxWidth: .infinity).padding(.vertical, 12)
                                    .background(questionCount == count ? palette.accent : palette.softAccent,
                                                in: RoundedRectangle(cornerRadius: 11))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }

                settingsCard(title: "🏷️ 問題カテゴリー") {
                    Picker("カテゴリー", selection: $category) {
                        Text("すべてのカテゴリー").tag("すべて")
                        ForEach(categories, id: \.self) { Text($0).tag($0) }
                    }
                    .pickerStyle(.menu).tint(palette.accent)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .onChange(of: category) { _, _ in chapter = "すべて" }
                }

                settingsCard(title: "📖 章・単元") {
                    Picker("章・単元", selection: $chapter) {
                        Text("すべての章・単元").tag("すべて")
                        ForEach(chapters, id: \.self) { Text($0).tag($0) }
                    }
                    .pickerStyle(.menu).tint(palette.accent)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    if chapters.isEmpty {
                        Text("章・単元が登録された問題はまだありません。")
                            .font(.caption).foregroundStyle(palette.secondary)
                    }
                }

                settingsCard(title: "✏️ 問題の種類") {
                    Picker("問題の種類", selection: $format) {
                        Text("すべて").tag("all")
                        Text("記述式").tag("written")
                        Text("説明せよ問題").tag("explain")
                        Text("選択式").tag("choice")
                        Text("並べ替え問題").tag("ordering")
                    }
                    .pickerStyle(.menu).tint(palette.accent)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }

                settingsCard(title: "🎯 問題の難易度") {
                    Picker("難易度", selection: $difficulty) {
                        Text("すべての難易度").tag("all")
                        Text("🟢 簡単な問題").tag("easy")
                        Text("🟡 普通の問題").tag("normal")
                        Text("🔴 難しい問題").tag("hard")
                    }
                    .pickerStyle(.menu).tint(palette.accent)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }

                VStack(alignment: .leading, spacing: 7) {
                    HStack {
                        Text("この条件で解ける問題")
                            .font(.subheadline.weight(.medium)).foregroundStyle(palette.text)
                        Spacer()
                        Text("\(availableQuestions.count)問")
                            .font(.title3.bold()).foregroundStyle(palette.accent)
                    }
                    if availableQuestions.count > 0 && availableQuestions.count < questionCount {
                        Text("問題数が足りないため、\(availableQuestions.count)問出題します。")
                            .font(.caption).foregroundStyle(palette.secondary)
                    }
                    if availableQuestions.isEmpty {
                        Text("この条件に合う問題はありません。カテゴリーや難易度を変更してください。")
                            .font(.caption).foregroundStyle(.orange)
                    }
                }
                .padding(16)
                .background(palette.softAccent, in: RoundedRectangle(cornerRadius: 16))

                Button(action: startStudy) {
                    HStack {
                        Image(systemName: "rocket.fill")
                        Text("学習スタート！")
                    }
                    .font(.headline).foregroundStyle(.white)
                    .frame(maxWidth: .infinity).padding(.vertical, 16)
                    .background(availableQuestions.isEmpty ? palette.secondary : palette.accent,
                                in: RoundedRectangle(cornerRadius: 15))
                }
                .buttonStyle(.plain).disabled(availableQuestions.isEmpty)
                .padding(.top, 2)
            }
            .padding(18).frame(maxWidth: 520).frame(maxWidth: .infinity)
            .padding(.bottom, 28)
        }
        .refreshable { await session.refresh() }
    }

    private func settingsCard<Content: View>(title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title).font(.system(size: 15, weight: .bold)).foregroundStyle(palette.text)
            content()
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.card, in: RoundedRectangle(cornerRadius: 17))
        .overlay(RoundedRectangle(cornerRadius: 17).stroke(palette.border, lineWidth: 0.8))
    }

    private var questionView: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text("問題 \(currentIndex + 1) / \(sessionQuestions.count)")
                        .font(.subheadline.weight(.bold)).foregroundStyle(palette.text)
                    Spacer()
                    Text("\(Int(Double(currentIndex + 1) / Double(sessionQuestions.count) * 100))%")
                        .font(.caption.bold()).foregroundStyle(palette.accent)
                }
                ProgressView(value: Double(currentIndex + 1), total: Double(sessionQuestions.count))
                    .tint(palette.accent)

                if let item = currentQuestion {
                    HStack(spacing: 7) {
                        tag(item.category)
                        if let chapter = item.chapter, !chapter.isEmpty { tag("📖 " + chapter) }
                        tag(difficultyLabel(item.difficulty))
                    }
                    Text("QUESTION")
                        .font(.system(size: 10, weight: .heavy)).tracking(1.4)
                        .foregroundStyle(palette.secondary)
                    Text(item.question)
                        .font(.system(size: 21, weight: .bold))
                        .foregroundStyle(palette.text).fixedSize(horizontal: false, vertical: true)

                    settingsCard(title: answerPrompt(for: item)) {
                        if item.type == "single" || item.type == "multiple" {
                            ForEach(Array((item.options ?? []).enumerated()), id: \.offset) { index, option in
                                Button {
                                    guard !checked else { return }
                                    if item.type == "single" { selectedOptions = [index] }
                                    else if selectedOptions.contains(index) { selectedOptions.remove(index) }
                                    else { selectedOptions.insert(index) }
                                } label: {
                                    HStack(spacing: 10) {
                                        Image(systemName: selectedOptions.contains(index) ? "checkmark.circle.fill" : "circle")
                                            .foregroundStyle(selectedOptions.contains(index) ? palette.accent : palette.secondary)
                                        Text(option).foregroundStyle(palette.text).multilineTextAlignment(.leading)
                                        Spacer()
                                    }
                                    .padding(12)
                                    .background(selectedOptions.contains(index) ? palette.softAccent : palette.background,
                                                in: RoundedRectangle(cornerRadius: 11))
                                }
                                .buttonStyle(.plain).disabled(checked)
                            }
                        } else if item.type == "ordering" {
                            Text("↑↓ボタンで正しい順番に並べ替えてください。")
                                .font(.caption).foregroundStyle(palette.secondary)
                            ForEach(Array(orderOptions.enumerated()), id: \.offset) { index, option in
                                HStack {
                                    Text("\(index + 1).").foregroundStyle(palette.secondary).frame(width: 24)
                                    Text(option).foregroundStyle(palette.text)
                                    Spacer()
                                    Button { moveOrderItem(index, by: -1) } label: {
                                        Image(systemName: "arrow.up")
                                    }.disabled(index == 0 || checked)
                                    Button { moveOrderItem(index, by: 1) } label: {
                                        Image(systemName: "arrow.down")
                                    }.disabled(index == orderOptions.count - 1 || checked)
                                }
                                .padding(11)
                                .background(palette.background, in: RoundedRectangle(cornerRadius: 10))
                            }
                        } else {
                            TextField(item.type == "explain" ? "説明を文章で入力" : "ここに答えを入力",
                                      text: $answer, axis: .vertical)
                                .lineLimit(3...7).padding(12)
                                .background(palette.background, in: RoundedRectangle(cornerRadius: 11))
                                .disabled(checked)
                        }
                    }

                    if !checked {
                        Button("わからない（未回答として記録）") {
                            Task { await checkAnswer(item, forceBlank: true) }
                        }
                        .font(.subheadline.weight(.semibold)).foregroundStyle(palette.secondary)
                        .frame(maxWidth: .infinity).padding(.vertical, 8)
                    }

                    if checked {
                        VStack(alignment: .leading, spacing: 9) {
                            Text(isCorrect ? "🎉 正解！" : "もう少し！")
                                .font(.title3.bold())
                                .foregroundStyle(isCorrect ? .green : .red)
                            Text("正しい答え：\(correctAnswerText(item))")
                                .font(.body.weight(.semibold)).foregroundStyle(palette.text)
                            if let explanation = item.explanation, !explanation.isEmpty {
                                Text("💡 解説").font(.subheadline.bold()).foregroundStyle(palette.text)
                                Text(explanation).font(.body).foregroundStyle(palette.secondary)
                            }
                            if let resultText { Text(resultText).font(.caption).foregroundStyle(.red) }
                        }
                        .padding(16).frame(maxWidth: .infinity, alignment: .leading)
                        .background(palette.softAccent, in: RoundedRectangle(cornerRadius: 15))
                    }

                    Button {
                        if checked {
                            currentIndex += 1
                            resetAnswerState()
                        } else {
                            Task { await checkAnswer(item) }
                        }
                    } label: {
                        Text(checked ? (currentIndex == sessionQuestions.count - 1 ? "結果を見る" : "次の問題へ") : (isSaving ? "記録中…" : "答え合わせ"))
                            .font(.headline).foregroundStyle(.white)
                            .frame(maxWidth: .infinity).padding(.vertical, 15)
                            .background(canSubmit(item) || checked ? palette.accent : palette.secondary,
                                        in: RoundedRectangle(cornerRadius: 14))
                    }
                    .buttonStyle(.plain).disabled(isSaving || (!checked && !canSubmit(item)))
                }
            }
            .padding(18).frame(maxWidth: 520).frame(maxWidth: .infinity)
            .padding(.bottom, 30)
        }
    }

    private var completionView: some View {
        VStack(spacing: 16) {
            Image(systemName: "checkmark.seal.fill")
                .font(.system(size: 54)).foregroundStyle(palette.accent)
            Text("学習お疲れさま！").font(.title2.bold()).foregroundStyle(palette.text)
            Text("\(sessionQuestions.count)問中 \(correctCount)問正解")
                .font(.title3.weight(.semibold)).foregroundStyle(palette.accent)
            Button("もう一度学習する") { returnToSettings() }
                .font(.headline).foregroundStyle(.white)
                .frame(maxWidth: .infinity).padding(.vertical, 15)
                .background(palette.accent, in: RoundedRectangle(cornerRadius: 14))
            Button("設定を変更する") { returnToSettings() }
                .font(.subheadline.weight(.semibold)).foregroundStyle(palette.accent)
        }
        .padding(24).frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func tag(_ text: String) -> some View {
        Text(text).font(.caption.weight(.semibold)).foregroundStyle(palette.accent)
            .padding(.horizontal, 9).padding(.vertical, 6)
            .background(palette.softAccent, in: Capsule())
    }

    private func difficultyLabel(_ value: String) -> String {
        switch value {
        case "easy": return "🟢 簡単"
        case "hard": return "🔴 難しい"
        default: return "🟡 普通"
        }
    }

    private func answerPrompt(for item: StudyQuestion) -> String {
        switch item.type {
        case "single": return "正しいものを1つ選んでね"
        case "multiple": return "正しいものをすべて選んでね"
        case "ordering": return "正しい順番に並べよう"
        case "explain": return "説明を文章で入力しよう"
        default: return "あなたの答え"
        }
    }

    private func correctAnswerText(_ item: StudyQuestion) -> String {
        if item.type == "single" || item.type == "multiple" {
            return (item.correctAnswers ?? []).sorted().compactMap { item.options?[$0] }.joined(separator: "、")
        }
        if item.type == "ordering" {
            return (item.correctOrder ?? item.options ?? []).joined(separator: " → ")
        }
        return item.answer ?? "解答なし"
    }

    private func canSubmit(_ item: StudyQuestion) -> Bool {
        if item.type == "single" || item.type == "multiple" { return !selectedOptions.isEmpty }
        if item.type == "ordering" { return !orderOptions.isEmpty }
        return !answer.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    private func startStudy() {
        let prioritized = prioritize(availableQuestions)
        sessionQuestions = prioritized.prefix(questionCount).map { shuffledQuestion($0) }
        currentIndex = 0
        correctCount = 0
        resetAnswerState()
    }

    private func prioritize(_ questions: [StudyQuestion]) -> [StudyQuestion] {
        var groups: [Int: [StudyQuestion]] = [0: [], 1: [], 2: [], 3: [], 4: []]
        for question in questions {
            let progress = session.progress.first { $0.questionID == question.cloudID }
            let priority: Int
            if progress?.manualReview == true { priority = 0 }
            else if (progress?.weaknessScore ?? 0) > 0 { priority = 1 }
            else if progress?.mastered == true { priority = 4 }
            else if (progress?.wrongCount ?? 0) == 0 && (progress?.consecutiveCorrect ?? 0) == 0 { priority = 2 }
            else { priority = 3 }
            groups[priority, default: []].append(question)
        }
        groups[0] = groups[0, default: []].shuffled()
        groups[1] = groups[1, default: []].sorted { lhs, rhs in
            let scoreA = session.progress.first { $0.questionID == lhs.cloudID }?.weaknessScore ?? 0
            let scoreB = session.progress.first { $0.questionID == rhs.cloudID }?.weaknessScore ?? 0
            return scoreA == scoreB ? lhs.id < rhs.id : scoreA > scoreB
        }
        groups[2] = groups[2, default: []].shuffled()
        groups[3] = groups[3, default: []].shuffled()
        groups[4] = groups[4, default: []].shuffled()
        return (0...4).flatMap { groups[$0] ?? [] }
    }


    private func shuffledQuestion(_ question: StudyQuestion) -> StudyQuestion {
        var copy = question
        guard let options = question.options, options.count > 1 else { return copy }
        if question.type == "ordering" {
            copy.options = options.shuffled()
            return copy
        }
        guard question.type == "single" || question.type == "multiple" else { return copy }
        let indexed = options.enumerated().map { ($0.offset, $0.element) }.shuffled()
        copy.options = indexed.map { $0.1 }
        let correct = Set(question.correctAnswers ?? [])
        copy.correctAnswers = indexed.enumerated().compactMap { newIndex, pair in
            correct.contains(pair.0) ? newIndex : nil
        }
        return copy
    }

    private func resetAnswerState() {
        answer = ""
        selectedOptions = []
        orderOptions = currentQuestion?.type == "ordering" ? (currentQuestion?.options ?? []).shuffled() : []
        checked = false
        isCorrect = false
        resultText = nil
    }

    private func returnToSettings() {
        sessionQuestions = []
        currentIndex = 0
        correctCount = 0
        resetAnswerState()
    }

    private func moveOrderItem(_ index: Int, by offset: Int) {
        let destination = index + offset
        guard orderOptions.indices.contains(index), orderOptions.indices.contains(destination), !checked else { return }
        orderOptions.swapAt(index, destination)
    }

    @MainActor
    private func checkAnswer(_ item: StudyQuestion, forceBlank: Bool = false) async {
        guard !checked, !isSaving else { return }
        let input: String
        let correct: Bool
        if forceBlank {
            input = ""
            correct = false
        } else if item.type == "single" || item.type == "multiple" {
            input = selectedOptions.sorted().compactMap { item.options?[$0] }.joined(separator: "、")
            correct = (item.correctAnswers ?? []).sorted() == selectedOptions.sorted()
        } else if item.type == "ordering" {
            input = orderOptions.joined(separator: "、")
            let expectedOrder = item.correctOrder ??
                (item.answer ?? "").components(separatedBy: CharacterSet(charactersIn: "、/|／"))
                    .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
                    .filter { !$0.isEmpty }
            correct = expectedOrder.count == orderOptions.count &&
                expectedOrder.enumerated().allSatisfy { $0.element == orderOptions[$0.offset] }
        } else {
            input = answer.trimmingCharacters(in: .whitespacesAndNewlines)
            let normalized = normalize(input)
            if item.type == "explain" {
                let keywords = item.requiredKeywords ?? []
                correct = !keywords.isEmpty && keywords.allSatisfy { normalized.contains(normalize($0)) }
            } else {
                let accepted = (item.answer ?? "").components(separatedBy: CharacterSet(charactersIn: "、/|／"))
                correct = accepted.contains { normalize($0) == normalized }
            }
        }
        isSaving = true
        defer { isSaving = false }
        do {
            try await SupabaseService.shared.saveAnswer(question: item, userAnswer: input, isCorrect: correct)
            checked = true
            isCorrect = correct
            if correct { correctCount += 1 }
            await session.refresh()
        } catch {
            resultText = "保存できませんでした：\(error.localizedDescription)"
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
    let onSelectTab: (String) -> Void
    private var palette: StudyPalette { session.palette }

    private var weakItems: [WeakItem] {
        session.questions.compactMap { question in
            guard let progress = session.progress.first(where: { $0.questionID == question.cloudID }),
                  progress.weaknessScore > 0 || progress.manualReview else { return nil }
            return WeakItem(question: question, progress: progress)
        }
        .sorted {
            if $0.progress.manualReview != $1.progress.manualReview {
                return $0.progress.manualReview
            }
            return $0.progress.weaknessScore > $1.progress.weaknessScore
        }
    }

    private var totalWrongCount: Int { weakItems.reduce(0) { $0 + $1.progress.wrongCount } }
    private var totalWeaknessScore: Int { weakItems.reduce(0) { $0 + Int($1.progress.weaknessScore) } }

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(spacing: 0) {
                welcomeCard
                VStack(spacing: 16) {
                    Button {
                        session.weakOnlyMode = true
                        onSelectTab("study")
                    } label: {
                        VStack(spacing: 4) {
                            Text("🧠 苦手問題だけを解く")
                                .font(.system(size: 16, weight: .heavy))
                            Text("カテゴリー・章を選んで集中復習")
                                .font(.system(size: 12, weight: .medium))
                                .opacity(0.92)
                        }
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                        .background(
                            LinearGradient(colors: [Color(red: 21/255, green: 148/255, blue: 91/255),
                                                    Color(red: 50/255, green: 189/255, blue: 123/255)],
                                           startPoint: .leading, endPoint: .trailing),
                            in: RoundedRectangle(cornerRadius: 16)
                        )
                        .shadow(color: Color(red: 24/255, green: 150/255, blue: 91/255).opacity(0.18), radius: 10, y: 5)
                    }
                    .buttonStyle(.plain)
                    .disabled(weakItems.isEmpty)
                    .opacity(weakItems.isEmpty ? 0.55 : 1)

                    statsGrid

                    VStack(alignment: .leading, spacing: 14) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("REVIEW LIST")
                                .font(.system(size: 9, weight: .heavy)).tracking(1.5)
                                .foregroundStyle(palette.secondary)
                            Text("復習する問題")
                                .font(.system(size: 19, weight: .heavy)).foregroundStyle(palette.text)
                        }

                        if weakItems.isEmpty {
                            VStack(spacing: 10) {
                                Text("🎉").font(.system(size: 42))
                                Text("苦手問題はまだありません！")
                                    .font(.system(size: 17, weight: .bold)).foregroundStyle(palette.text)
                                Text("問題を解いて、復習が必要な問題を見つけよう。")
                                    .font(.system(size: 13)).foregroundStyle(palette.secondary)
                                    .multilineTextAlignment(.center)
                            }
                            .frame(maxWidth: .infinity).padding(.vertical, 30)
                            .padding(.horizontal, 18)
                            .background(palette.isDark ? palette.card : Color(red: 240/255, green: 250/255, blue: 244/255),
                                        in: RoundedRectangle(cornerRadius: 18))
                            .overlay(RoundedRectangle(cornerRadius: 18).stroke(palette.border, lineWidth: 1))
                        } else {
                            LazyVStack(spacing: 14) {
                                ForEach(Array(weakItems.enumerated()), id: \.element.id) { index, item in
                                    weakQuestionCard(item, index: index)
                                }
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)

                    Button {
                        onSelectTab("home")
                    } label: {
                        HStack(spacing: 12) {
                            Text("🏠").font(.system(size: 22))
                            VStack(alignment: .leading, spacing: 3) {
                                Text("ホームに戻る").font(.system(size: 14, weight: .bold))
                                Text("学習メニューに戻る").font(.system(size: 11)).foregroundStyle(palette.secondary)
                            }
                            Spacer()
                            Text("›").font(.system(size: 25, weight: .medium)).foregroundStyle(palette.secondary)
                        }
                        .foregroundStyle(palette.text).padding(16)
                        .background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                        .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.border, lineWidth: 1))
                    }
                    .buttonStyle(.plain)
                }
                .padding(.horizontal, 19)
                .padding(.top, 16)
                .padding(.bottom, 28)
            }
            .frame(maxWidth: 480).frame(maxWidth: .infinity)
        }
        .background(palette.background.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
        .refreshable { await session.refresh() }
        .task { if session.questions.isEmpty { await session.refresh() } }
    }

    private var welcomeCard: some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 7) {
                Text("WEAK QUESTIONS")
                    .font(.system(size: 9, weight: .heavy)).tracking(1.5)
                    .foregroundStyle(.white.opacity(0.82))
                Text("苦手問題")
                    .font(.system(size: 23, weight: .heavy)).foregroundStyle(.white)
                Text("間違えた問題を復習して、苦手を克服しよう！")
                    .font(.system(size: 11, weight: .medium)).foregroundStyle(.white.opacity(0.9))
            }
            Spacer(minLength: 0)
            Text("📕").font(.system(size: 53))
        }
        .padding(21).frame(maxWidth: .infinity, minHeight: 153, alignment: .leading)
        .background(LinearGradient(colors: [palette.heroStart, palette.heroEnd],
                                   startPoint: .topLeading, endPoint: .bottomTrailing),
                    in: RoundedRectangle(cornerRadius: 22))
        .padding(.horizontal, 19).padding(.top, 8)
    }

    private var statsGrid: some View {
        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 11) {
            statCard(icon: "📝", title: "復習が必要な問題", value: "\(weakItems.count)", unit: "問")
            statCard(icon: "❌", title: "累計の間違い", value: "\(totalWrongCount)", unit: "回")
            statCard(icon: "🧠", title: "現在の苦手度合計", value: "\(totalWeaknessScore)", unit: "ポイント")
        }
    }

    private func statCard(icon: String, title: String, value: String, unit: String) -> some View {
        HStack(spacing: 13) {
            Text(icon).font(.system(size: 25)).frame(width: 42, height: 42)
                .background(palette.softAccent, in: RoundedRectangle(cornerRadius: 12))
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.system(size: 11, weight: .medium)).foregroundStyle(palette.secondary)
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text(value).font(.system(size: 21, weight: .heavy)).foregroundStyle(palette.text)
                    Text(unit).font(.system(size: 10, weight: .medium)).foregroundStyle(palette.secondary)
                }
            }
            Spacer()
        }
        .padding(13).frame(maxWidth: .infinity, minHeight: 76, alignment: .leading)
        .background(palette.card, in: RoundedRectangle(cornerRadius: 18))
        .overlay(RoundedRectangle(cornerRadius: 15).stroke(palette.border, lineWidth: 0.8))
    }

    private func weakQuestionCard(_ item: WeakItem, index: Int) -> some View {
        let score = item.progress.weaknessScore
        let level = score >= 5 ? "重点復習" : score >= 3 ? "苦手" : score >= 1 ? "復習中" : "克服済み"
        let levelColor: Color = score >= 5 ? .red : score >= 3 ? .orange : .green
        return VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("#\(index + 1)").font(.system(size: 12, weight: .bold)).foregroundStyle(palette.accent)
                Spacer()
                Text("\(item.progress.wrongCount)回間違い")
                    .font(.system(size: 11, weight: .bold)).foregroundStyle(Color(red: 0.87, green: 0.39, blue: 0.31))
                    .padding(.horizontal, 10).padding(.vertical, 6)
                    .background(Color(red: 1, green: 0.94, blue: 0.92), in: Capsule())
            }
            Text(item.question.question)
                .font(.system(size: 16, weight: .bold)).foregroundStyle(palette.text)
                .lineSpacing(5).fixedSize(horizontal: false, vertical: true)
            Text("📚 \(item.question.category)\(item.question.chapter.map { $0.isEmpty ? "" : " / " + $0 } ?? "")")
                .font(.system(size: 12)).foregroundStyle(palette.secondary)
            VStack(alignment: .leading, spacing: 7) {
                HStack {
                    Text("現在の苦手度").font(.system(size: 11)).foregroundStyle(palette.secondary)
                    Spacer()
                    Text(level).font(.system(size: 11, weight: .bold)).foregroundStyle(levelColor)
                }
                GeometryReader { proxy in
                    ZStack(alignment: .leading) {
                        Capsule().fill(palette.border)
                        Capsule().fill(levelColor).frame(width: proxy.size.width * min(max(score * 0.1, 0), 1))
                    }
                }
                .frame(height: 7)
                Text("苦手度：\(Int(score))ポイント")
                    .font(.system(size: 10)).foregroundStyle(palette.secondary)
            }
            HStack(spacing: 10) {
                HStack { Text("🔥 連続正解"); Spacer(); Text("\(item.progress.consecutiveCorrect)回").fontWeight(.bold) }
                HStack { Text("📊 累計ミス"); Spacer(); Text("\(item.progress.wrongCount)回").fontWeight(.bold) }
            }
            .font(.system(size: 10)).foregroundStyle(palette.secondary)
            if item.progress.manualReview {
                Text("📌 手動チェック済み")
                    .font(.system(size: 11, weight: .semibold)).foregroundStyle(palette.accent)
            }
        }
        .padding(17).frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.card, in: RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.border, lineWidth: 1))
        .shadow(color: .black.opacity(palette.isDark ? 0.12 : 0.04), radius: 7, y: 3)
    }
}

private struct NativeSelfImprovementScreen: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    private var palette: StudyPalette { session.palette }
    private var highPriorityCount: Int { session.improvementObservations.filter { $0.priority == "high" }.count }

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 15) {
                HStack {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("自動学習・自己改善システム").font(.system(size: 9, weight: .heavy)).tracking(1.2).foregroundStyle(palette.accent)
                        Text("改善案の評価・管理").font(.system(size: 22, weight: .heavy)).foregroundStyle(palette.text)
                        Text("AIの診断シグナルと保存された改善案を確認します。")
                            .font(.system(size: 12)).foregroundStyle(palette.secondary)
                    }
                    Spacer()
                    Text("🧠").font(.system(size: 38))
                }
                .padding(20).background(LinearGradient(colors: [palette.heroStart, palette.heroEnd], startPoint: .topLeading, endPoint: .bottomTrailing), in: RoundedRectangle(cornerRadius: 20))
                .foregroundStyle(.white)
                HStack {
                    Button("← ホームに戻る") { dismiss() }.font(.system(size: 12, weight: .bold)).foregroundStyle(palette.accent)
                    Spacer()
                    Button { Task { await session.refreshSelfImprovement() } } label: {
                        Label("分析を更新", systemImage: "arrow.clockwise").font(.system(size: 12, weight: .bold)).foregroundStyle(palette.accent)
                    }
                }
                if session.isLoadingSelfImprovement && session.improvementObservations.isEmpty {
                    ProgressView("改善データを読み込んでいます…").frame(maxWidth: .infinity).padding(25)
                } else if let error = session.selfImprovementError, session.improvementObservations.isEmpty && session.improvementProposals.isEmpty {
                    VStack(alignment: .leading, spacing: 7) {
                        Text("診断データを読み込めませんでした。").font(.system(size: 13, weight: .bold)).foregroundStyle(palette.text)
                        Text(error).font(.system(size: 11)).foregroundStyle(.red)
                    }
                    .padding(17).frame(maxWidth: .infinity, alignment: .leading).background(palette.card, in: RoundedRectangle(cornerRadius: 15))
                } else {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                        improvementStat("検出した改善候補", value: session.improvementObservations.count)
                        improvementStat("優先度：高", value: highPriorityCount)
                        improvementStat("保存した改善案", value: session.improvementProposals.count)
                    }
                    VStack(alignment: .leading, spacing: 12) {
                        Text("改善候補の評価").font(.system(size: 16, weight: .bold)).foregroundStyle(palette.text)
                        if session.improvementObservations.isEmpty {
                            Text("まだ分析できる改善候補がありません。AIが改善候補を検出すると、ここに評価結果が表示されます。")
                                .font(.system(size: 12)).foregroundStyle(palette.secondary)
                        } else {
                            ForEach(session.improvementObservations) { item in
                                VStack(alignment: .leading, spacing: 7) {
                                    HStack {
                                        Text(item.priority == "high" ? "優先度：高" : item.priority == "medium" ? "優先度：中" : "優先度：通常")
                                            .font(.system(size: 10, weight: .bold)).foregroundStyle(item.priority == "high" ? .red : palette.accent)
                                        Spacer()
                                        Text(item.status).font(.system(size: 9)).foregroundStyle(palette.secondary)
                                    }
                                    Text(item.title.isEmpty ? item.signalType : item.title)
                                        .font(.system(size: 14, weight: .bold)).foregroundStyle(palette.text)
                                    if !item.summary.isEmpty {
                                        Text(item.summary).font(.system(size: 11)).foregroundStyle(palette.secondary)
                                    }
                                }
                                .padding(12).frame(maxWidth: .infinity, alignment: .leading)
                                .background(palette.background, in: RoundedRectangle(cornerRadius: 12))
                            }
                        }
                    }
                    .padding(16).background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                    VStack(alignment: .leading, spacing: 12) {
                        Text("保存した修正案").font(.system(size: 16, weight: .bold)).foregroundStyle(palette.text)
                        if session.improvementProposals.isEmpty {
                            Text("まだ修正案はありません。改善候補を検出すると、ここから確認できます。")
                                .font(.system(size: 12)).foregroundStyle(palette.secondary)
                        }
                        ForEach(session.improvementProposals) { proposal in
                            VStack(alignment: .leading, spacing: 9) {
                                HStack {
                                    Text("優先度：" + (proposal.priority == "high" ? "高" : proposal.priority == "medium" ? "中" : "通常"))
                                        .font(.system(size: 10, weight: .bold)).foregroundStyle(palette.accent)
                                    Spacer()
                                    Text(statusLabel(proposal.status)).font(.system(size: 10, weight: .bold)).foregroundStyle(palette.secondary)
                                }
                                Text(proposal.title).font(.system(size: 14, weight: .bold)).foregroundStyle(palette.text)
                                Text(proposal.summary).font(.system(size: 11)).foregroundStyle(palette.secondary)
                                if !proposal.targetFiles.isEmpty {
                                    Text("対象ファイル：" + proposal.targetFiles.joined(separator: " / "))
                                        .font(.system(size: 10)).foregroundStyle(palette.secondary)
                                }
                                Text("影響度 \(proposal.impactScore)/100 ・ リスク：\(riskLabel(proposal.riskLevel)) ・ 信頼度：\(confidenceLabel(proposal.confidence))")
                                    .font(.system(size: 10, weight: .semibold)).foregroundStyle(palette.text)
                                if !proposal.riskReason.isEmpty {
                                    Text("リスク評価：\(proposal.riskReason)").font(.system(size: 10)).foregroundStyle(palette.secondary)
                                }
                                if proposal.status == "draft" {
                                    HStack {
                                        Button("実装準備を承認") { Task { try? await session.setImprovementProposalStatus(proposal, status: "approved") } }
                                            .font(.system(size: 11, weight: .bold)).foregroundStyle(.white)
                                            .padding(.horizontal, 12).padding(.vertical, 9).background(palette.accent, in: RoundedRectangle(cornerRadius: 9))
                                        Button("却下") { Task { try? await session.setImprovementProposalStatus(proposal, status: "rejected") } }
                                            .font(.system(size: 11, weight: .bold)).foregroundStyle(.red)
                                            .padding(.horizontal, 12).padding(.vertical, 9).background(Color.red.opacity(0.08), in: RoundedRectangle(cornerRadius: 9))
                                    }
                                } else if proposal.status == "approved" {
                                    Text("承認済み。コード変更はまだ行われていません。")
                                        .font(.system(size: 10, weight: .semibold)).foregroundStyle(palette.accent)
                                }
                            }
                            .padding(14).frame(maxWidth: .infinity, alignment: .leading)
                            .background(palette.background, in: RoundedRectangle(cornerRadius: 13))
                        }
                    }
                    .padding(16).background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                    Text("このネイティブ画面では診断・改善案の確認と承認状態の変更に対応しています。コード生成・既存コード理解・コード案の検証機能は引き続き移植が必要です。")
                        .font(.system(size: 10)).foregroundStyle(palette.secondary)
                }
            }
            .padding(18).frame(maxWidth: 520).frame(maxWidth: .infinity).padding(.bottom, 25)
        }
        .background(palette.background.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("閉じる") { dismiss() } } }
        .task { if session.improvementObservations.isEmpty && session.improvementProposals.isEmpty { await session.refreshSelfImprovement() } }
    }

    private func improvementStat(_ title: String, value: Int) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title).font(.system(size: 10)).foregroundStyle(palette.secondary)
            Text("\(value)件").font(.system(size: 22, weight: .heavy)).foregroundStyle(palette.text)
        }
        .padding(13).frame(maxWidth: .infinity, minHeight: 72, alignment: .leading)
        .background(palette.card, in: RoundedRectangle(cornerRadius: 15))
        .overlay(RoundedRectangle(cornerRadius: 15).stroke(palette.border, lineWidth: 0.8))
    }

    private func statusLabel(_ value: String) -> String {
        switch value { case "draft": return "確認待ち"; case "approved": return "実装準備を承認済み"; case "rejected": return "却下"; case "applied": return "実装済み"; default: return value }
    }
    private func riskLabel(_ value: String) -> String { value == "high" ? "高" : value == "medium" ? "中" : "低" }
    private func confidenceLabel(_ value: String) -> String { value == "high" ? "高" : value == "medium" ? "中" : "低" }
}

private struct NativeGeminiUsageScreen: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    private var palette: StudyPalette { session.palette }
    private var summary: NativeGeminiUsageSummary? { session.geminiUsageSummary }

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 15) {
                HStack {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("HOST TOOLS").font(.system(size: 9, weight: .heavy)).tracking(1.5).foregroundStyle(palette.accent)
                        Text("AI API管理").font(.system(size: 24, weight: .heavy)).foregroundStyle(palette.text)
                        Text("使用回数・残量・エラーを確認できます。")
                            .font(.system(size: 12)).foregroundStyle(palette.secondary)
                    }
                    Spacer()
                    Text("📊").font(.system(size: 38))
                }
                .padding(20).background(LinearGradient(colors: [palette.heroStart, palette.heroEnd], startPoint: .topLeading, endPoint: .bottomTrailing), in: RoundedRectangle(cornerRadius: 20))
                .foregroundStyle(.white)
                HStack {
                    Button("← ホームに戻る") { dismiss() }.font(.system(size: 12, weight: .bold)).foregroundStyle(palette.accent)
                    Spacer()
                    Button { Task { await session.refreshGeminiUsage() } } label: {
                        Label("更新", systemImage: "arrow.clockwise").font(.system(size: 12, weight: .bold)).foregroundStyle(palette.accent)
                    }
                }
                if session.isLoadingGeminiUsage && summary == nil {
                    ProgressView("API使用量を読み込んでいます…").frame(maxWidth: .infinity).padding(25)
                } else if let error = session.geminiUsageError, summary == nil {
                    Text("使用量データを取得できませんでした。\\n\(error)")
                        .font(.system(size: 12)).foregroundStyle(.red).padding(17)
                        .frame(maxWidth: .infinity, alignment: .leading).background(palette.card, in: RoundedRectangle(cornerRadius: 15))
                } else if let summary {
                    let today = summary.today
                    let minute = summary.minute
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                        usageStat("本日のリクエスト", value: (today?.requests ?? 0).formatted(), unit: "回")
                        usageStat("直近1分のリクエスト", value: (minute?.requests ?? 0).formatted(), unit: "回")
                        usageStat("直近1分の入力トークン", value: (minute?.inputTokens ?? 0).formatted(), unit: "tokens")
                        usageStat("成功 / 失敗 / 上限停止", value: "\((today?.success ?? 0).formatted()) / \((today?.errors ?? 0).formatted()) / \((today?.blocked ?? 0).formatted())", unit: "")
                    }
                    VStack(alignment: .leading, spacing: 12) {
                        Text("利用上限と安全マージン").font(.system(size: 16, weight: .bold)).foregroundStyle(palette.text)
                        usageMeter("RPM（1分間のリクエスト数）", used: minute?.requests ?? 0, limit: summary.limits?.appRPM ?? 0, provider: summary.limits?.providerRPM ?? 0)
                        usageMeter("TPM（1分間の入力トークン数）", used: minute?.inputTokens ?? 0, limit: summary.limits?.appTPM ?? 0, provider: summary.limits?.providerTPM ?? 0)
                        usageMeter("RPD（1日間のリクエスト数）", used: today?.requests ?? 0, limit: summary.limits?.appRPD ?? 0, provider: summary.limits?.providerRPD ?? 0)
                    }
                    .padding(16).background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                    VStack(alignment: .leading, spacing: 11) {
                        Text("プロバイダー別の利用状況（本日）").font(.system(size: 16, weight: .bold)).foregroundStyle(palette.text)
                        if (summary.providers ?? []).isEmpty { Text("本日のAPI利用記録はまだありません。").font(.system(size: 12)).foregroundStyle(palette.secondary) }
                        ForEach(summary.providers ?? [], id: \.provider) { item in
                            usageRow(title: item.provider.uppercased(), detail: "\(item.requests ?? 0)回（成功 \(item.success ?? 0) / 失敗 \(item.errors ?? 0) / 上限停止 \(item.blocked ?? 0)）")
                        }
                    }
                    .padding(16).background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                    VStack(alignment: .leading, spacing: 11) {
                        Text("機能別の利用状況（本日）").font(.system(size: 16, weight: .bold)).foregroundStyle(palette.text)
                        if (summary.features ?? []).isEmpty { Text("本日のAPI利用記録はまだありません。").font(.system(size: 12)).foregroundStyle(palette.secondary) }
                        ForEach(summary.features ?? [], id: \.feature) { item in
                            usageRow(title: featureLabel(item.feature), detail: "\(item.requests ?? 0)回（成功 \(item.success ?? 0) / 失敗 \(item.errors ?? 0)）")
                        }
                    }
                    .padding(16).background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                    Text("この画面はStudyAI経由のAPI使用量を表示します。StudyAI以外から同じAPIキーで行った利用は含まれません。")
                        .font(.system(size: 10)).foregroundStyle(palette.secondary)
                }
                if let error = session.geminiUsageError, summary != nil {
                    Text("更新に失敗しました：\(error)").font(.system(size: 10)).foregroundStyle(.orange)
                }
            }
            .padding(18).frame(maxWidth: 520).frame(maxWidth: .infinity).padding(.bottom, 25)
        }
        .background(palette.background.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("閉じる") { dismiss() } } }
        .task { if summary == nil { await session.refreshGeminiUsage() } }
    }

    private func usageStat(_ title: String, value: String, unit: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title).font(.system(size: 10)).foregroundStyle(palette.secondary)
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(value).font(.system(size: 21, weight: .heavy)).foregroundStyle(palette.text).minimumScaleFactor(0.65).lineLimit(1)
                if !unit.isEmpty { Text(unit).font(.system(size: 9)).foregroundStyle(palette.secondary) }
            }
        }
        .padding(13).frame(maxWidth: .infinity, minHeight: 76, alignment: .leading)
        .background(palette.card, in: RoundedRectangle(cornerRadius: 15))
        .overlay(RoundedRectangle(cornerRadius: 15).stroke(palette.border, lineWidth: 0.8))
    }

    private func usageMeter(_ title: String, used: Int, limit: Int, provider: Int) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack { Text(title).font(.system(size: 12, weight: .bold)).foregroundStyle(palette.text); Spacer(); Text("\(used.formatted()) / \(limit.formatted())").font(.system(size: 11, weight: .semibold)).foregroundStyle(palette.accent) }
            GeometryReader { proxy in
                ZStack(alignment: .leading) {
                    Capsule().fill(palette.border)
                    Capsule().fill(palette.accent).frame(width: proxy.size.width * (limit > 0 ? min(1, CGFloat(used) / CGFloat(limit)) : 0))
                }
            }.frame(height: 7)
            Text("StudyAI安全上限：\(limit.formatted()) / Google上限：\(provider.formatted())")
                .font(.system(size: 9)).foregroundStyle(palette.secondary)
        }
    }

    private func usageRow(title: String, detail: String) -> some View {
        HStack(alignment: .top) {
            Text(title).font(.system(size: 11, weight: .semibold)).foregroundStyle(palette.text)
            Spacer(minLength: 10)
            Text(detail).font(.system(size: 10)).foregroundStyle(palette.secondary).multilineTextAlignment(.trailing)
        }
        .padding(.vertical, 7)
        .overlay(alignment: .bottom) { Rectangle().fill(palette.border).frame(height: 0.6) }
    }

    private func featureLabel(_ key: String) -> String {
        switch key {
        case "explanation_grade": return "説明せよ問題の採点"
        case "question_generation": return "問題の自動生成"
        case "chat_assistant": return "AIアシスタント"
        case "mentor_analysis": return "自己改善メンター"
        case "unknown_phrase_analysis": return "未知フレーズ分析"
        case "groq_connection_test": return "Groq接続テスト"
        case "cloudflare_fallback_test": return "Cloudflare第3予備AIテスト"
        default: return key
        }
    }
}

private struct NativeAIReportsScreen: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    private var palette: StudyPalette { session.palette }

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 16) {
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("HOST TOOLS").font(.system(size: 9, weight: .heavy)).tracking(1.5).foregroundStyle(palette.accent)
                        Text("AI報告").font(.system(size: 24, weight: .heavy)).foregroundStyle(palette.text)
                        Text("AIがまだ対応できなかったフレーズを確認できます。")
                            .font(.system(size: 12)).foregroundStyle(palette.secondary)
                    }
                    Spacer()
                    Text("✦").font(.system(size: 40)).foregroundStyle(palette.accent)
                }
                .padding(20)
                .background(LinearGradient(colors: [palette.heroStart, palette.heroEnd], startPoint: .topLeading, endPoint: .bottomTrailing), in: RoundedRectangle(cornerRadius: 20))
                .foregroundStyle(.white)

                HStack {
                    Button("← ホームに戻る") { dismiss() }
                        .font(.system(size: 12, weight: .bold)).foregroundStyle(palette.accent)
                    Spacer()
                    Button { Task { await session.refreshAIReports() } } label: {
                        Label("更新", systemImage: "arrow.clockwise")
                            .font(.system(size: 12, weight: .bold)).foregroundStyle(palette.accent)
                    }
                }

                if session.isLoadingAIReports {
                    ProgressView("AI報告を読み込んでいます…")
                        .frame(maxWidth: .infinity).padding(28)
                        .background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                } else if let error = session.aiReportsError {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("読み込みに失敗しました。Supabaseのテーブル設定と権限を確認してください。")
                            .font(.system(size: 13, weight: .semibold)).foregroundStyle(palette.text)
                        Text(error).font(.system(size: 11)).foregroundStyle(.red)
                    }
                    .padding(17).frame(maxWidth: .infinity, alignment: .leading)
                    .background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                } else if session.aiReports.isEmpty {
                    VStack(spacing: 10) {
                        Text("🌙").font(.system(size: 38))
                        Text("まだAI報告はありません").font(.system(size: 16, weight: .bold)).foregroundStyle(palette.text)
                        Text("新しい未対応フレーズが届くと、ここに表示されます。")
                            .font(.system(size: 12)).foregroundStyle(palette.secondary).multilineTextAlignment(.center)
                    }
                    .frame(maxWidth: .infinity).padding(26)
                    .background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                } else {
                    Text("受信した報告：\(session.aiReports.count)件")
                        .font(.system(size: 13, weight: .bold)).foregroundStyle(palette.text)
                    ForEach(session.aiReports) { report in
                        VStack(alignment: .leading, spacing: 10) {
                            HStack {
                                Text("未対応フレーズ").font(.system(size: 10, weight: .bold)).foregroundStyle(palette.accent)
                                    .padding(.horizontal, 9).padding(.vertical, 5).background(palette.softAccent, in: Capsule())
                                Spacer()
                                Text(report.createdAt).font(.system(size: 9)).foregroundStyle(palette.secondary)
                            }
                            Text(report.phrase).font(.system(size: 15, weight: .semibold)).foregroundStyle(palette.text)
                            Text("送信元：\(report.senderEmail ?? "メールアドレス非公開")")
                                .font(.system(size: 10)).foregroundStyle(palette.secondary)
                        }
                        .padding(16).frame(maxWidth: .infinity, alignment: .leading)
                        .background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                        .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.border, lineWidth: 0.8))
                    }
                }
            }
            .padding(18).frame(maxWidth: 520).frame(maxWidth: .infinity).padding(.bottom, 24)
        }
        .background(palette.background.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("閉じる") { dismiss() } } }
        .task { if session.aiReports.isEmpty && !session.isLoadingAIReports { await session.refreshAIReports() } }
    }
}

private struct ChatBubble: Identifiable {
    let id = UUID()
    let role: String
    let content: String
}

private struct NativeChatScreen: View {
    @EnvironmentObject private var session: AppSession
    @State private var message = ""
    @State private var messages: [ChatBubble] = []
    @State private var isSending = false
    @State private var isLoadingHistory = false
    @State private var loadError: String?
    @State private var isVoiceReplyEnabled = false
    @State private var isFileImporterPresented = false
    @State private var selectedPhoto: PhotosPickerItem?
    @State private var speechSynthesizer = AVSpeechSynthesizer()
    @StateObject private var voiceInput = NativeVoiceInput()
    @FocusState private var inputFocused: Bool

    private var palette: StudyPalette { session.palette }

    var body: some View {
        VStack(spacing: 0) {
            chatHeader
            if let loadError {
                HStack(spacing: 8) {
                    Image(systemName: "exclamationmark.triangle.fill")
                    Text(loadError).font(.caption)
                    Spacer()
                    Button("再読込") { Task { await loadHistory() } }.font(.caption.weight(.bold))
                }
                .foregroundStyle(palette.isDark ? Color.orange : Color(red: 0.65, green: 0.34, blue: 0.08))
                .padding(.horizontal, 14).padding(.vertical, 9).background(palette.softAccent)
            }
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 16) {
                        if isLoadingHistory && messages.isEmpty {
                            ProgressView("会話履歴を読み込んでいます…")
                                .frame(maxWidth: .infinity).padding(.top, 35)
                        }
                        ForEach(messages) { item in messageRow(item).id(item.id) }
                        if isSending {
                            HStack(spacing: 9) {
                                ProgressView()
                                Text("考えています…").font(.caption).foregroundStyle(palette.secondary)
                                Spacer()
                            }
                            .padding(12).background(palette.card, in: RoundedRectangle(cornerRadius: 15))
                        }
                    }
                    .padding(.horizontal, 14).padding(.vertical, 18)
                }
                .background(palette.background)
                .scrollDismissesKeyboard(.interactively)
                .onChange(of: messages.count) { _ in
                    if let last = messages.last {
                        withAnimation(.easeOut(duration: 0.22)) { proxy.scrollTo(last.id, anchor: .bottom) }
                    }
                }
            }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            chatComposer
                .padding(.horizontal, 12).padding(.top, 7).padding(.bottom, 8)
                .background(.clear)
        }
        .background(palette.background)
        .toolbar(.hidden, for: .navigationBar)
        .task { if messages.isEmpty { await loadHistory() } }
        .onChange(of: selectedPhoto) { newValue in
            guard let newValue else { return }
            Task { await appendPhotoText(from: newValue) }
        }
        .fileImporter(isPresented: $isFileImporterPresented, allowedContentTypes: [.plainText, .pdf], allowsMultipleSelection: false) { result in
            appendDocumentText(from: result)
        }
        .onChange(of: voiceInput.transcribedText) { text in
            guard !text.isEmpty else { return }
            message = text
            inputFocused = true
        }
        .onChange(of: voiceInput.errorMessage) { error in
            if let error { loadError = error }
        }
    }

    private var chatComposer: some View {
        HStack(alignment: .bottom, spacing: 8) {
            Menu {
                PhotosPicker(selection: $selectedPhoto, matching: .images) {
                    Label("写真・画像を追加（文字を読み取り）", systemImage: "photo")
                }
                Button { isFileImporterPresented = true } label: {
                    Label("テキスト・PDFを追加", systemImage: "doc")
                }
                Button {
                    isVoiceReplyEnabled.toggle()
                    if !isVoiceReplyEnabled { speechSynthesizer.stopSpeaking(at: .immediate) }
                } label: {
                    Label(isVoiceReplyEnabled ? "音声読み上げをオフ" : "音声読み上げをオン",
                          systemImage: isVoiceReplyEnabled ? "speaker.slash" : "speaker.wave.2")
                }
            } label: {
                Image(systemName: "plus")
                    .font(.system(size: 19, weight: .medium))
                    .foregroundStyle(palette.text)
                    .frame(width: 38, height: 38)
                    .background(palette.isDark ? Color.white.opacity(0.12) : Color.black.opacity(0.055), in: Circle())
            }
            .accessibilityLabel("添付と音声設定")

            TextField("StudyAIに質問する…", text: $message, axis: .vertical)
                .lineLimit(1...6)
                .font(.system(size: 16))
                .foregroundStyle(palette.text)
                .tint(palette.accent)
                .padding(.leading, 5)
                .padding(.vertical, 10)
                .focused($inputFocused)
                .submitLabel(.send)
                .onSubmit { Task { await sendMessage() } }
                .accessibilityLabel("StudyAIに質問する")

            if message.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                Button {
                    if voiceInput.isRecording {
                        voiceInput.stop()
                    } else {
                        inputFocused = false
                        voiceInput.start()
                    }
                } label: {
                    Image(systemName: voiceInput.isRecording ? "stop.fill" : "mic.fill")
                        .font(.system(size: 17, weight: .semibold))
                        .foregroundStyle(voiceInput.isRecording ? .red : palette.text)
                        .frame(width: 38, height: 38)
                        .background(palette.isDark ? Color.white.opacity(0.12) : Color.black.opacity(0.055), in: Circle())
                }
                .accessibilityLabel(voiceInput.isRecording ? "音声入力を停止" : "音声入力")
            } else {
                Button { Task { await sendMessage() } } label: {
                    Image(systemName: "arrow.up")
                        .font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
                        .frame(width: 36, height: 36).background(palette.accent, in: Circle())
                }
                .disabled(isSending)
                .opacity(isSending ? 0.45 : 1)
                .accessibilityLabel("送信")
            }
        }
        .padding(.horizontal, 8).padding(.vertical, 6)
        .background {
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .fill(.ultraThinMaterial)
                .overlay {
                    RoundedRectangle(cornerRadius: 28, style: .continuous)
                        .fill(LinearGradient(
                            colors: [Color.white.opacity(palette.isDark ? 0.13 : 0.48),
                                     Color.white.opacity(palette.isDark ? 0.025 : 0.10),
                                     Color.clear],
                            startPoint: .topLeading, endPoint: .bottomTrailing
                        ))
                }
        }
        .overlay {
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .strokeBorder(
                    LinearGradient(
                        colors: [Color.white.opacity(palette.isDark ? 0.32 : 0.78),
                                 palette.border.opacity(0.55),
                                 Color.white.opacity(palette.isDark ? 0.07 : 0.24)],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    ), lineWidth: 0.9
                )
        }
        .shadow(color: .black.opacity(palette.isDark ? 0.22 : 0.10), radius: 15, x: 0, y: 5)
    }

    private var chatHeader: some View {
        HStack(spacing: 11) {
            ZStack {
                RoundedRectangle(cornerRadius: 14).fill(palette.softAccent).frame(width: 42, height: 42)
                Image(systemName: "brain.head.profile").font(.system(size: 22, weight: .semibold)).foregroundStyle(palette.accent)
            }
            VStack(alignment: .leading, spacing: 3) {
                Text("StudyAI").font(.system(size: 16, weight: .bold)).foregroundStyle(palette.text)
                HStack(spacing: 5) {
                    Circle().fill(Color.green).frame(width: 6, height: 6)
                    Text("学習アシスタント").font(.system(size: 10, weight: .medium)).foregroundStyle(palette.secondary)
                }
            }
            Spacer()
            if isVoiceReplyEnabled {
                Image(systemName: "speaker.wave.2.fill").foregroundStyle(palette.accent).font(.system(size: 14))
            }
            if isLoadingHistory {
                ProgressView().scaleEffect(0.85)
            } else {
                Button { Task { await loadHistory() } } label: {
                    Image(systemName: "arrow.clockwise").font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(palette.accent).frame(width: 36, height: 36).background(palette.softAccent, in: Circle())
                }.accessibilityLabel("会話履歴を再読み込み")
            }
        }
        .padding(.horizontal, 16).frame(height: 66).background(palette.card)
        .overlay(alignment: .bottom) { Rectangle().fill(palette.border).frame(height: 0.7) }
    }

    private func messageRow(_ item: ChatBubble) -> some View {
        HStack(alignment: .bottom, spacing: 8) {
            if item.role == "assistant" {
                ZStack {
                    RoundedRectangle(cornerRadius: 9).fill(palette.softAccent)
                    Image(systemName: "brain.head.profile").font(.system(size: 14, weight: .semibold)).foregroundStyle(palette.accent)
                }.frame(width: 27, height: 27)
                Text(item.content).font(.system(size: 14)).lineSpacing(4).foregroundStyle(palette.text)
                    .padding(.horizontal, 14).padding(.vertical, 11).frame(maxWidth: .infinity, alignment: .leading)
                    .background(palette.card, in: RoundedRectangle(cornerRadius: 17))
                    .overlay(RoundedRectangle(cornerRadius: 17).stroke(palette.border, lineWidth: 0.8))
                Spacer(minLength: 25)
            } else {
                Spacer(minLength: 40)
                Text(item.content).font(.system(size: 14)).lineSpacing(4).foregroundStyle(.white)
                    .padding(.horizontal, 14).padding(.vertical, 11).frame(maxWidth: 300, alignment: .leading)
                    .background(palette.accent, in: RoundedRectangle(cornerRadius: 17))
            }
        }
    }

    @MainActor
    private func appendPhotoText(from item: PhotosPickerItem) async {
        do {
            guard let data = try await item.loadTransferable(type: Data.self),
                  let image = UIImage(data: data), let cgImage = image.cgImage else {
                loadError = "画像を読み込めませんでした。"
                return
            }
            let request = VNRecognizeTextRequest()
            request.recognitionLevel = .accurate
            request.recognitionLanguages = ["ja-JP", "en-US"]
            request.usesLanguageCorrection = true
            try VNImageRequestHandler(cgImage: cgImage).perform([request])
            let recognized = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
            guard !recognized.isEmpty else {
                loadError = "画像から文字を読み取れませんでした。"
                return
            }
            message += (message.isEmpty ? "" : "\n\n") + "【画像から読み取った文字】\n" + recognized
            inputFocused = true
            loadError = nil
        } catch {
            loadError = "画像の文字読み取りに失敗しました: \(error.localizedDescription)"
        }
    }

    @MainActor
    private func appendDocumentText(from result: Result<[URL], Error>) {
        do {
            guard let url = try result.get().first else { return }
            let hasAccess = url.startAccessingSecurityScopedResource()
            defer { if hasAccess { url.stopAccessingSecurityScopedResource() } }
            let extracted: String
            if url.pathExtension.lowercased() == "pdf" {
                guard let document = PDFDocument(url: url) else {
                    loadError = "PDFを開けませんでした。"
                    return
                }
                extracted = (0..<document.pageCount).compactMap { document.page(at: $0)?.string }.joined(separator: "\n")
            } else {
                extracted = try String(contentsOf: url, encoding: .utf8)
            }
            guard !extracted.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
                loadError = "ファイルからテキストを取得できませんでした。"
                return
            }
            message += (message.isEmpty ? "" : "\n\n") + "【添付ファイル: \(url.lastPathComponent)】\n" + extracted
            inputFocused = true
            loadError = nil
        } catch {
            loadError = "ファイルを読み込めませんでした: \(error.localizedDescription)"
        }
    }

    @MainActor
    private func loadHistory() async {
        guard !isLoadingHistory else { return }
        isLoadingHistory = true
        defer { isLoadingHistory = false }
        do {
            let history = try await SupabaseService.shared.loadChatHistory()
            messages = history.map { ChatBubble(role: $0.role, content: $0.content) }
            if messages.isEmpty {
                messages = [ChatBubble(role: "assistant", content:
                    "こんにちは！StudyAIだよ！🌱\n勉強の質問や学習相談を気軽にしてね！\n\n登録されている問題を使った出題や、学習状況の分析もできるよ！")]
            }
            loadError = nil
        } catch {
            loadError = error.localizedDescription
            if messages.isEmpty {
                messages = [ChatBubble(role: "assistant", content:
                    "こんにちは！StudyAIだよ！🌱\n会話履歴を読み込めなかったけれど、新しい質問は送れるよ。")]
            }
        }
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
        let context = messages.suffix(13).dropLast().map { ["role": $0.role, "text": $0.content] }
        do {
            let answer = try await SupabaseService.shared.askAssistant(prompt, conversation: Array(context))
            messages.append(ChatBubble(role: "assistant", content: answer))
            if isVoiceReplyEnabled {
                let utterance = AVSpeechUtterance(string: answer)
                utterance.voice = AVSpeechSynthesisVoice(language: "ja-JP")
                utterance.rate = AVSpeechUtteranceDefaultSpeechRate
                speechSynthesizer.speak(utterance)
            }
            do {
                try await SupabaseService.shared.saveChatExchange(userMessage: prompt, assistantMessage: answer)
                loadError = nil
            } catch {
                loadError = "回答は取得できましたが、会話履歴を保存できませんでした: \(error.localizedDescription)"
            }
        } catch {
            messages.append(ChatBubble(role: "assistant", content: "ごめんね。回答を取得できませんでした。\n\(error.localizedDescription)"))
        }
    }
}

private struct AccountScreen: View {
    @EnvironmentObject private var session: AppSession
    let onSelectTab: (String) -> Void
    @State private var goalInput = ""
    @State private var isSavingGoal = false
    @State private var message: String?

    private var palette: StudyPalette { session.palette }

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 15) {
                HStack {
                    VStack(alignment: .leading, spacing: 5) {
                        Text("MY PAGE")
                            .font(.system(size: 9, weight: .heavy))
                            .tracking(1.6)
                            .foregroundStyle(palette.isDark ? palette.secondary : palette.accent)
                        Text("マイページ")
                            .font(.system(size: 23, weight: .heavy))
                            .foregroundStyle(palette.text)
                        Text("自分の学習情報を確認しよう！")
                            .font(.system(size: 11))
                            .foregroundStyle(palette.secondary)
                    }
                    Spacer()
                    Text("👤").font(.system(size: 48))
                }
                .padding(20)
                .background(
                    LinearGradient(colors: [palette.heroStart, palette.heroEnd],
                                   startPoint: .topLeading, endPoint: .bottomTrailing),
                    in: RoundedRectangle(cornerRadius: 22)
                )
                .foregroundStyle(.white)

                settingCard(icon: "paintpalette.fill", title: "画面テーマ",
                            description: "StudyAI全体の表示モードを切り替えます。") {
                    HStack(spacing: 9) {
                        themeButton(title: "☀️ 白モード", value: "light")
                        themeButton(title: "🌙 黒モード", value: "dark")
                    }
                }

                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 11) {
                    accountStat(icon: "📚", title: "登録した問題", value: "\(session.questions.count)", unit: "問")
                    accountStat(icon: "🌱", title: "アカウント", value: "登録済み", unit: "")
                }

                settingCard(icon: "target", title: "1日の目標問題数",
                            description: "自分に合った目標を設定しよう！") {
                    HStack(spacing: 8) {
                        TextField("20", text: $goalInput)
                            .keyboardType(.numberPad)
                            .textFieldStyle(.roundedBorder)
                            .frame(width: 95)
                        Text("問 / 日").font(.system(size: 12)).foregroundStyle(palette.secondary)
                        Spacer()
                        Button {
                            Task { await saveGoal() }
                        } label: {
                            if isSavingGoal { ProgressView().tint(.white) }
                            else { Text("保存").font(.system(size: 13, weight: .bold)) }
                        }
                        .disabled(isSavingGoal)
                        .foregroundStyle(.white)
                        .padding(.horizontal, 17)
                        .padding(.vertical, 10)
                        .background(palette.accent, in: RoundedRectangle(cornerRadius: 11))
                    }
                    if let message {
                        Text(message).font(.caption).foregroundStyle(palette.secondary)
                    }
                }

                settingCard(icon: "envelope.fill", title: "登録メールアドレス",
                            description: SupabaseService.shared.currentUserEmail ?? "メールアドレスを取得できません") { EmptyView() }

                settingCard(icon: "icloud.fill", title: "クラウド保存",
                            description: "問題と学習設定はあなたのアカウントに保存されています。") { EmptyView() }

                Button { onSelectTab("home") } label: {
                    HStack(spacing: 12) {
                        Text("🏠").font(.system(size: 22))
                        VStack(alignment: .leading, spacing: 3) {
                            Text("ホームに戻る").font(.system(size: 14, weight: .bold))
                            Text("学習メニューに戻る").font(.system(size: 10)).foregroundStyle(palette.secondary)
                        }
                        Spacer()
                        Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(palette.secondary)
                    }
                    .foregroundStyle(palette.text).padding(16)
                    .background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                    .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.border, lineWidth: 1))
                }
                .buttonStyle(.plain)

                Button {
                    Task { await session.signOut() }
                } label: {
                    HStack(spacing: 12) {
                        Image(systemName: "rectangle.portrait.and.arrow.right")
                            .font(.system(size: 19, weight: .semibold))
                        VStack(alignment: .leading, spacing: 3) {
                            Text("ログアウト").font(.system(size: 14, weight: .bold))
                            Text("アカウントからログアウトする").font(.system(size: 10))
                                .opacity(0.75)
                        }
                        Spacer()
                        Image(systemName: "chevron.right").font(.caption.weight(.bold))
                    }
                    .foregroundStyle(Color.red)
                    .padding(16)
                    .background(palette.card, in: RoundedRectangle(cornerRadius: 16))
                    .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.border, lineWidth: 1))
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 19)
            .padding(.top, 14)
            .padding(.bottom, 30)
            .frame(maxWidth: 480)
            .frame(maxWidth: .infinity)
        }
        .background(palette.background.ignoresSafeArea())
        .navigationTitle("マイページ")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { goalInput = String(session.dailyGoal) }
        .tint(palette.accent)
    }

    private func accountStat(icon: String, title: String, value: String, unit: String) -> some View {
        HStack(spacing: 10) {
            Text(icon).font(.system(size: 20)).frame(width: 36, height: 36)
                .background(palette.softAccent, in: RoundedRectangle(cornerRadius: 11))
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.system(size: 9)).foregroundStyle(palette.secondary)
                HStack(alignment: .firstTextBaseline, spacing: 3) {
                    Text(value).font(.system(size: 16, weight: .heavy)).foregroundStyle(palette.text)
                    if !unit.isEmpty { Text(unit).font(.system(size: 9)).foregroundStyle(palette.secondary) }
                }
            }
            Spacer(minLength: 0)
        }
        .padding(13).frame(maxWidth: .infinity, minHeight: 76, alignment: .leading)
        .background(palette.card, in: RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.border, lineWidth: 0.8))
    }

    private func themeButton(title: String, value: String) -> some View {
        let selected = session.studyTheme == value
        return Button { session.setStudyTheme(value) } label: {
            Text(title)
                .font(.system(size: 12, weight: .bold))
                .foregroundStyle(selected ? .white : palette.text)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 12)
                .background(selected ? palette.accent : palette.softAccent, in: RoundedRectangle(cornerRadius: 11))
        }
        .buttonStyle(.plain)
    }

    private func settingCard<Content: View>(
        icon: String, title: String, description: String,
        @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: 11) {
            HStack(alignment: .top, spacing: 10) {
                Text(icon == "paintpalette.fill" ? "🎨" : icon == "target" ? "🎯" : icon == "envelope.fill" ? "✉️" : "☁️")
                    .font(.system(size: 22))
                VStack(alignment: .leading, spacing: 4) {
                    Text(title).font(.system(size: 14, weight: .bold)).foregroundStyle(palette.text)
                    Text(description).font(.system(size: 11)).foregroundStyle(palette.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            content()
        }
        .padding(15)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.card, in: RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.border, lineWidth: 1))
        .shadow(color: .black.opacity(palette.isDark ? 0.14 : 0.025), radius: 10, y: 3)
    }

    @MainActor
    private func saveGoal() async {
        guard let value = Int(goalInput), (1...10000).contains(value) else {
            message = "目標は1〜10000の整数で入力してね。"
            return
        }
        isSavingGoal = true
        defer { isSavingGoal = false }
        do {
            try await session.updateDailyGoal(value)
            message = "目標問題数を保存したよ！"
        } catch {
            message = error.localizedDescription
        }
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