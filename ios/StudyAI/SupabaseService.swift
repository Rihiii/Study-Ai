import Foundation
import Security

enum StudyAIError: LocalizedError {
    case configuration(String)
    case http(Int, String)
    case invalidResponse
    case notSignedIn

    var errorDescription: String? {
        switch self {
        case .configuration(let message): return message
        case .http(let code, let message):
            if code == 400 && message.contains("invalid_credentials") {
                return "メールアドレスまたはパスワードが正しくありません。入力内容を確認してください。新規登録した直後の場合は、確認メールの認証が必要なことがあります。"
            }
            return "サーバーエラー (\(code)): \(message)"
        case .invalidResponse: return "サーバーからの応答を読み取れませんでした。"
        case .notSignedIn: return "ログインしてください。"
        }
    }
}

private struct AuthPayload: Encodable { let email: String; let password: String }
private struct RefreshPayload: Encodable { let refreshToken: String; enum CodingKeys: String, CodingKey { case refreshToken = "refresh_token" } }
private struct AuthResult: Decodable {
    let accessToken: String?
    let refreshToken: String?
    let user: AuthUser?
    enum CodingKeys: String, CodingKey {
        case accessToken = "access_token"
        case refreshToken = "refresh_token"
        case user
    }
}
private struct AuthUser: Decodable { let id: String; let email: String? }

final class SupabaseService {
    static let shared = SupabaseService()
    private let sessionKey = "studyai.supabase.access-token"
    private let refreshKey = "studyai.supabase.refresh-token"
    private let userIDKey = "studyai.supabase.user-id"
    private let userEmailKey = "studyai.supabase.user-email"
    var currentUserID: String? { UserDefaults.standard.string(forKey: userIDKey) }
    var currentUserEmail: String? { UserDefaults.standard.string(forKey: userEmailKey) }

    private var baseURL: URL {
        let configured = (Bundle.main.object(forInfoDictionaryKey: "SUPABASE_URL") as? String)?
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return URL(string: configured.flatMap { $0.isEmpty ? nil : $0 } ?? NativeAppConfiguration.supabaseURL)!
    }

    private var apiKey: String {
        let configured = (Bundle.main.object(forInfoDictionaryKey: "SUPABASE_PUBLISHABLE_KEY") as? String)?
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return configured.flatMap { $0.isEmpty ? nil : $0 } ?? NativeAppConfiguration.supabasePublishableKey
    }

    var isSignedIn: Bool { KeychainStore.read(sessionKey) != nil }

    private init() {}

    private func validate() throws {
        guard baseURL.scheme == "https", baseURL.host != nil else {
            throw StudyAIError.configuration("Supabase URLの設定を確認してください。")
        }
        guard !apiKey.isEmpty else {
            throw StudyAIError.configuration("SupabaseのPublishable Keyが設定されていません。")
        }
    }

    private func request(path: String, method: String = "GET", body: Data? = nil,
                         authenticated: Bool = true, prefer: String? = nil) throws -> URLRequest {
        try validate()
        guard let url = URL(string: path, relativeTo: baseURL)?.absoluteURL else { throw StudyAIError.invalidResponse }
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue(apiKey, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if authenticated, let token = KeychainStore.read(sessionKey) {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        } else {
            request.setValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
        }
        if let prefer { request.setValue(prefer, forHTTPHeaderField: "Prefer") }
        request.httpBody = body
        return request
    }

    private func send<T: Decodable>(_ request: URLRequest, as type: T.Type) async throws -> T {
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw StudyAIError.invalidResponse }

        let requestPath = request.url?.path ?? ""
        let isAuthenticationRequest = requestPath.hasSuffix("/auth/v1/token") || requestPath.hasSuffix("/auth/v1/signup")
        if http.statusCode == 401,
           !isAuthenticationRequest,
           request.value(forHTTPHeaderField: "Authorization")?.hasPrefix("Bearer ") == true,
           let refreshToken = KeychainStore.read(refreshKey),
           let newAccessToken = try? await refreshSession(refreshToken) {
            var retry = request
            retry.setValue("Bearer \(newAccessToken)", forHTTPHeaderField: "Authorization")
            let (retryData, retryResponse) = try await URLSession.shared.data(for: retry)
            guard let retryHTTP = retryResponse as? HTTPURLResponse else { throw StudyAIError.invalidResponse }
            guard (200..<300).contains(retryHTTP.statusCode) else {
                throw StudyAIError.http(retryHTTP.statusCode, String(data: retryData, encoding: .utf8) ?? "")
            }
            return try decode(type, from: retryData)
        }

        guard (200..<300).contains(http.statusCode) else {
            throw StudyAIError.http(http.statusCode, String(data: data, encoding: .utf8) ?? "")
        }
        return try decode(type, from: data)
    }

    private func decode<T: Decodable>(_ type: T.Type, from data: Data) throws -> T {
        do {
            return try JSONDecoder.supabase.decode(type, from: data)
        } catch let error as DecodingError {
            let detail: String
            switch error {
            case .keyNotFound(let key, let context):
                detail = "必要な項目「\(key.stringValue)」がありません（\(context.codingPath.map(\.stringValue).joined(separator: "."))）。"
            case .typeMismatch(let expected, let context):
                detail = "データ型が一致しません（\(context.codingPath.map(\.stringValue).joined(separator: "."))、期待値: \(expected)）。"
            case .valueNotFound(let expected, let context):
                detail = "必須データが空です（\(context.codingPath.map(\.stringValue).joined(separator: "."))、期待値: \(expected)）。"
            case .dataCorrupted(let context):
                detail = "JSONデータが壊れています（\(context.codingPath.map(\.stringValue).joined(separator: "."))）。"
            @unknown default:
                detail = error.localizedDescription
            }
            throw StudyAIError.configuration("サーバー応答の解析に失敗しました。\(detail)")
        }
    }

    private func refreshSession(_ refreshToken: String) async throws -> String {
        let body = try JSONEncoder().encode(RefreshPayload(refreshToken: refreshToken))
        let refreshRequest = try request(path: "auth/v1/token?grant_type=refresh_token",
                                         method: "POST", body: body, authenticated: false)
        let (data, response) = try await URLSession.shared.data(for: refreshRequest)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            KeychainStore.delete(sessionKey)
            KeychainStore.delete(refreshKey)
            throw StudyAIError.notSignedIn
        }
        let auth = try JSONDecoder.supabase.decode(AuthResult.self, from: data)
        guard let accessToken = auth.accessToken else { throw StudyAIError.invalidResponse }
        KeychainStore.save(accessToken, for: sessionKey)
        if let nextRefresh = auth.refreshToken { KeychainStore.save(nextRefresh, for: refreshKey) }
        if let email = auth.user?.email { UserDefaults.standard.set(email, forKey: userEmailKey) }
        if let id = auth.user?.id { UserDefaults.standard.set(id, forKey: userIDKey) }
        return accessToken
    }

    func signIn(email: String, password: String) async throws {
        let body = try JSONEncoder().encode(AuthPayload(email: email, password: password))
        let req = try request(path: "auth/v1/token?grant_type=password", method: "POST",
                              body: body, authenticated: false)
        let auth = try await send(req, as: AuthResult.self)
        if let token = auth.accessToken { KeychainStore.save(token, for: sessionKey) }
        if let refresh = auth.refreshToken { KeychainStore.save(refresh, for: refreshKey) }
        if let id = auth.user?.id { UserDefaults.standard.set(id, forKey: userIDKey) }
        if let accountEmail = auth.user?.email { UserDefaults.standard.set(accountEmail, forKey: userEmailKey) }
    }

    func signUp(email: String, password: String) async throws {
        let body = try JSONEncoder().encode(AuthPayload(email: email, password: password))
        let req = try request(path: "auth/v1/signup", method: "POST", body: body, authenticated: false)
        let auth = try await send(req, as: AuthResult.self)
        if let token = auth.accessToken { KeychainStore.save(token, for: sessionKey) }
        if let refresh = auth.refreshToken { KeychainStore.save(refresh, for: refreshKey) }
        if let id = auth.user?.id { UserDefaults.standard.set(id, forKey: userIDKey) }
        if let accountEmail = auth.user?.email { UserDefaults.standard.set(accountEmail, forKey: userEmailKey) }
    }

    func loadCurrentUserEmail() async throws -> String? {
        let req = try request(path: "auth/v1/user", authenticated: true)
        let user = try await send(req, as: AuthUser.self)
        if let id = user.id as String? { UserDefaults.standard.set(id, forKey: userIDKey) }
        if let email = user.email { UserDefaults.standard.set(email, forKey: userEmailKey) }
        return user.email
    }

    func signOut() async {
        if let req = try? request(path: "auth/v1/logout", method: "POST") {
            _ = try? await URLSession.shared.data(for: req)
        }
        KeychainStore.delete(sessionKey)
        KeychainStore.delete(refreshKey)
        UserDefaults.standard.removeObject(forKey: userIDKey)
        UserDefaults.standard.removeObject(forKey: userEmailKey)
    }

    func fetchQuestions() async throws -> [StudyQuestion] {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let req = try request(path: "rest/v1/questions?select=*&order=created_at.desc")
        return try await send(req, as: [StudyQuestion].self)
    }

    func insertQuestion(_ question: StudyQuestion) async throws {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let body = try JSONEncoder.supabase.encode(question)
        let req = try request(path: "rest/v1/questions", method: "POST", body: body,
                              prefer: "return=minimal")
        let (_, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw StudyAIError.http((response as? HTTPURLResponse)?.statusCode ?? -1, "問題を保存できませんでした。")
        }
    }

    func deleteQuestion(id: String) async throws {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let escaped = id.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? id
        let req = try request(path: "rest/v1/questions?id=eq.\(escaped)", method: "DELETE",
                              prefer: "return=minimal")
        let (_, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw StudyAIError.http((response as? HTTPURLResponse)?.statusCode ?? -1, "問題を削除できませんでした。")
        }
    }


    func loadQuestions() async throws -> [StudyQuestion] {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let req = try request(path: "rest/v1/questions?select=id,question_data&order=created_at.asc")
        let rows = try await send(req, as: [QuestionRow].self)
        return rows.map { row in
            var item = row.questionData
            item.cloudID = row.id
            return item
        }
    }

    func saveQuestion(_ question: StudyQuestion) async throws {
        guard isSignedIn, let userID = currentUserID else { throw StudyAIError.notSignedIn }
        let payload: [String: Any] = [
            "user_id": userID,
            "question_data": [
                "id": question.id,
                "question": question.question,
                "category": question.category,
                "chapter": question.chapter ?? "",
                "type": question.type,
                "difficulty": question.difficulty,
                "answer": question.answer ?? "",
                "options": question.options ?? [],
                "correctAnswers": question.correctAnswers ?? [],
                "requiredKeywords": question.requiredKeywords ?? [],
                "explanation": question.explanation ?? ""
            ]
        ]
        let body = try JSONSerialization.data(withJSONObject: payload)
        let req = try request(path: "rest/v1/questions", method: "POST", body: body,
                              prefer: "return=minimal")
        let (_, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw StudyAIError.http((response as? HTTPURLResponse)?.statusCode ?? -1,
                                    "問題を保存できませんでした。")
        }
    }

    func removeQuestion(cloudID: String) async throws {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let id = cloudID.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? cloudID
        let req = try request(path: "rest/v1/questions?id=eq.\(id)", method: "DELETE",
                              prefer: "return=minimal")
        let (_, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw StudyAIError.http((response as? HTTPURLResponse)?.statusCode ?? -1,
                                    "問題を削除できませんでした。")
        }
    }

    func loadTodayStudyRecords() async throws -> [NativeStudyRecord] {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let startOfDay = Calendar.current.startOfDay(for: Date())
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime]
        let rawStart = formatter.string(from: startOfDay)
        let allowed = CharacterSet.urlQueryAllowed.subtracting(CharacterSet(charactersIn: "+&="))
        let encodedStart = rawStart.addingPercentEncoding(withAllowedCharacters: allowed) ?? rawStart
        let req = try request(path: "rest/v1/study_records?select=is_correct&created_at=gte.\(encodedStart)&order=created_at.asc")
        return try await send(req, as: [NativeStudyRecord].self)
    }

    func loadDailyGoal() async throws -> Int {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let req = try request(path: "rest/v1/study_settings?select=daily_goal&limit=1")
        let rows = try await send(req, as: [StudySettings].self)
        return rows.first?.dailyGoal ?? 20
    }



    func generateQuestions(prompt: String, subject: String, count: Int) async throws -> [StudyQuestion] {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let body = try JSONSerialization.data(withJSONObject: [
            "mode": "generate_questions",
            "message": prompt,
            "subject": subject,
            "topic": "",
            "count": min(20, max(1, count)),
            "studyContext": ""
        ])
        let req = try request(path: "functions/v1/studyai-gemini-assistant", method: "POST", body: body)
        let result = try await send(req, as: GeneratedQuestionResponse.self)
        guard result.success == true, let questions = result.questions, !questions.isEmpty else {
            throw StudyAIError.configuration(result.error ?? "AIが問題を生成できませんでした。")
        }
        return questions
    }

    func askAssistant(_ message: String, conversation: [[String: String]]) async throws -> String {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let displayGuidance = """
        表示形式の指示：
        - 通常の文章は読みやすい日本語で回答する。
        - 見出しはMarkdownの # / ##、重要語句は **太字** を使う。必要な場合だけ > [!IMPORTANT] で重要事項を囲む。
        - 数値の比較・推移を説明する場合、元データが会話内にあるときだけ、次の形式でグラフを出力してよい：
          ```studyai-chart
          {"type":"bar","title":"グラフのタイトル","labels":["項目A","項目B"],"values":[10,20],"unit":"件"}
          ```
          typeはbarまたはline。labelsとvaluesの数は一致させる。元データがない場合は数値を作らず、グラフを出さない。
        - 関連画像が本当に必要で、直接表示できるHTTPS画像URLが確実な場合のみ、![画像の説明](https://...) 形式を使う。画像URLを推測・捏造しない。
        - グラフ・画像・強調表示は理解に役立つ場合だけ使い、毎回むやみに付けない。
        """
        let formattedMessage = displayGuidance + "\n\nユーザーの質問：\n" + message
        let body = try JSONSerialization.data(withJSONObject: [
            "message": formattedMessage,
            "conversation": conversation,
            "allowLearning": true
        ])
        let req = try request(path: "functions/v1/studyai-gemini-assistant", method: "POST", body: body)
        let result = try await send(req, as: AssistantReply.self)
        guard result.success == true, let answer = result.answer, !answer.isEmpty else {
            throw StudyAIError.configuration(result.error ?? "AIから回答を取得できませんでした。")
        }
        return answer
    }

    func loadChatHistory() async throws -> [NativeChatMessage] {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let req = try request(path: "rest/v1/chat_messages?select=id,role,content,created_at&order=created_at.asc&limit=1000")
        return try await send(req, as: [NativeChatMessage].self)
    }

    func saveChatExchange(userMessage: String, assistantMessage: String) async throws {
        guard isSignedIn, let userID = currentUserID else { throw StudyAIError.notSignedIn }
        let payload: [[String: Any]] = [
            ["user_id": userID, "role": "user", "content": userMessage, "metadata": [:]],
            ["user_id": userID, "role": "assistant", "content": assistantMessage, "metadata": [:]]
        ]
        let body = try JSONSerialization.data(withJSONObject: payload)
        let req = try request(path: "rest/v1/chat_messages", method: "POST", body: body,
                              prefer: "return=minimal")
        let (_, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw StudyAIError.http((response as? HTTPURLResponse)?.statusCode ?? -1,
                                    "会話履歴を保存できませんでした。")
        }
    }


    func updateManualReview(questionID: String, enabled: Bool, current: NativeQuestionProgress?) async throws {
        guard isSignedIn, let userID = currentUserID else { throw StudyAIError.notSignedIn }
        let payload: [String: Any] = [
            "user_id": userID,
            "question_id": questionID,
            "wrong_count": current?.wrongCount ?? 0,
            "weakness_score": current?.weaknessScore ?? 0,
            "consecutive_correct": current?.consecutiveCorrect ?? 0,
            "mastered": current?.mastered ?? false,
            "manual_review": enabled
        ]
        let body = try JSONSerialization.data(withJSONObject: payload)
        let req = try request(path: "rest/v1/question_progress?on_conflict=user_id,question_id", method: "POST", body: body,
                              prefer: "resolution=merge-duplicates,return=minimal")
        let (_, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw StudyAIError.http((response as? HTTPURLResponse)?.statusCode ?? -1, "復習チェックを保存できませんでした。")
        }
    }

    func loadImprovementObservations() async throws -> [NativeImprovementObservation] {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let req = try request(path: "rest/v1/ai_improvement_observations?select=id,signal_type,priority,title,summary,status,created_at&order=created_at.desc&limit=2000")
        return try await send(req, as: [NativeImprovementObservation].self)
    }

    func loadImprovementProposals() async throws -> [NativeImprovementProposal] {
        guard isSignedIn, let userID = currentUserID else { throw StudyAIError.notSignedIn }
        let escaped = userID.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? userID
        let req = try request(path: "rest/v1/ai_improvement_proposals?select=id,signal_type,title,priority,impact_score,confidence,risk_level,risk_reason,target_files,summary,implementation_plan,test_plan,code_generation_prompt,status,created_at&user_id=eq.\(escaped)&order=created_at.desc&limit=100")
        return try await send(req, as: [NativeImprovementProposal].self)
    }

    func updateImprovementProposalStatus(id: String, status: String) async throws {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let escaped = id.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? id
        let body = try JSONSerialization.data(withJSONObject: ["status": status])
        let req = try request(path: "rest/v1/ai_improvement_proposals?id=eq.\(escaped)", method: "PATCH", body: body, prefer: "return=minimal")
        let (_, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw StudyAIError.http((response as? HTTPURLResponse)?.statusCode ?? -1, "改善案の状態を更新できませんでした。")
        }
    }

    func loadGeminiUsageSummary() async throws -> NativeGeminiUsageSummary {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let body = try JSONSerialization.data(withJSONObject: [String: Any]())
        let req = try request(path: "rest/v1/rpc/get_gemini_usage_summary", method: "POST", body: body)
        return try await send(req, as: NativeGeminiUsageSummary.self)
    }

    func loadAIReports() async throws -> [NativeAIReport] {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let req = try request(path: "rest/v1/ai_reports?select=id,phrase,sender_email,created_at&order=created_at.desc")
        return try await send(req, as: [NativeAIReport].self)
    }

    func loadQuestionProgress() async throws -> [NativeQuestionProgress] {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let req = try request(path: "rest/v1/question_progress?select=question_id,wrong_count,weakness_score,consecutive_correct,mastered,manual_review")
        return try await send(req, as: [NativeQuestionProgress].self)
    }

    func saveAnswer(question: StudyQuestion, userAnswer: String, isCorrect: Bool) async throws {
        guard isSignedIn, let userID = currentUserID, let questionID = question.cloudID else {
            throw StudyAIError.notSignedIn
        }
        let now = ISO8601DateFormatter().string(from: Date())
        let snapshot: [String: Any] = [
            "id": question.id, "question": question.question, "category": question.category,
            "chapter": question.chapter ?? "", "type": question.type,
            "difficulty": question.difficulty, "answer": question.answer ?? "",
            "_studyAiUserAnswer": userAnswer, "_studyAiIsCorrect": isCorrect,
            "_studyAiAnsweredAt": now
        ]
        let record: [String: Any] = [
            "user_id": userID, "question_id": questionID,
            "is_correct": isCorrect, "question_snapshot": snapshot
        ]
        let recordBody = try JSONSerialization.data(withJSONObject: record)
        let recordRequest = try request(path: "rest/v1/study_records", method: "POST",
                                        body: recordBody, prefer: "return=minimal")
        let (_, recordResponse) = try await URLSession.shared.data(for: recordRequest)
        guard let recordHTTP = recordResponse as? HTTPURLResponse,
              (200..<300).contains(recordHTTP.statusCode) else {
            throw StudyAIError.http((recordResponse as? HTTPURLResponse)?.statusCode ?? -1,
                                    "学習履歴を保存できませんでした。")
        }

        let progressRequest = try request(path: "rest/v1/question_progress?select=*")
        let rows = try await send(progressRequest, as: [[String: AnyCodable]].self)
        let current = rows.first { $0["question_id"]?.stringValue == questionID }
        let oldWeakness = current?["weakness_score"]?.doubleValue ?? 0
        let oldWrong = current?["wrong_count"]?.intValue ?? 0
        let oldStreak = current?["consecutive_correct"]?.intValue ?? 0
        let manual = current?["manual_review"]?.boolValue ?? false
        let nextWeakness = isCorrect ? max(0, oldWeakness - 1) : oldWeakness + 1
        let nextWrong = isCorrect ? oldWrong : oldWrong + 1
        let nextStreak = isCorrect ? oldStreak + 1 : 0
        let progress: [String: Any] = [
            "user_id": userID, "question_id": questionID,
            "wrong_count": nextWrong, "weakness_score": nextWeakness,
            "consecutive_correct": nextStreak, "mastered": nextStreak >= 3,
            "manual_review": manual, "last_answered_at": now, "last_asked_at": now
        ]
        let progressBody = try JSONSerialization.data(withJSONObject: progress)
        let upsert = try request(path: "rest/v1/question_progress?on_conflict=user_id,question_id",
                                 method: "POST", body: progressBody,
                                 prefer: "resolution=merge-duplicates,return=minimal")
        let (_, progressResponse) = try await URLSession.shared.data(for: upsert)
        guard let progressHTTP = progressResponse as? HTTPURLResponse,
              (200..<300).contains(progressHTTP.statusCode) else {
            throw StudyAIError.http((progressResponse as? HTTPURLResponse)?.statusCode ?? -1,
                                    "学習進捗を保存できませんでした。")
        }
    }

    func saveDailyGoal(_ goal: Int) async throws {
        guard isSignedIn, let userID = currentUserID else { throw StudyAIError.notSignedIn }
        let body = try JSONSerialization.data(withJSONObject: ["user_id": userID, "daily_goal": goal])
        let req = try request(path: "rest/v1/study_settings?on_conflict=user_id", method: "POST",
                              body: body, prefer: "resolution=merge-duplicates,return=minimal")
        let (_, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw StudyAIError.http((response as? HTTPURLResponse)?.statusCode ?? -1,
                                    "1日の目標を保存できませんでした。")
        }
    }

    func fetchDailyGoal() async throws -> Int {
        guard isSignedIn else { throw StudyAIError.notSignedIn }
        let req = try request(path: "rest/v1/study_settings?select=daily_goal&limit=1")
        let values = try await send(req, as: [StudySettings].self)
        return values.first?.dailyGoal ?? 20
    }
}

private extension JSONDecoder {
    static var supabase: JSONDecoder {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        return decoder
    }
}
private extension JSONEncoder {
    static var supabase: JSONEncoder {
        let encoder = JSONEncoder()
        encoder.keyEncodingStrategy = .convertToSnakeCase
        encoder.dateEncodingStrategy = .iso8601
        return encoder
    }
}

private struct AnyCodable: Decodable {
    let value: Any
    init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if let v = try? c.decode(String.self) { value = v }
        else if let v = try? c.decode(Int.self) { value = v }
        else if let v = try? c.decode(Double.self) { value = v }
        else if let v = try? c.decode(Bool.self) { value = v }
        else { value = NSNull() }
    }
    var stringValue: String? { value as? String }
    var intValue: Int? { value as? Int }
    var doubleValue: Double? { value as? Double }
    var boolValue: Bool? { value as? Bool }
}

private enum KeychainStore {
    private static let service = "jp.studyai.ios"

    static func save(_ value: String, for account: String) {
        let data = Data(value.utf8)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(query as CFDictionary)
        var insert = query
        insert[kSecValueData as String] = data
        SecItemAdd(insert as CFDictionary, nil)
    }

    static func read(_ account: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func delete(_ account: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(query as CFDictionary)
    }
}
