import Foundation

struct StudyQuestion: Identifiable, Codable, Hashable {
    var cloudID: String?
    var id: String
    var question: String
    var category: String
    var chapter: String?
    var type: String
    var difficulty: String
    var answer: String?
    var options: [String]?
    var correctAnswers: [Int]?
    var correctOrder: [String]?
    var requiredKeywords: [String]?
    var explanation: String?

    enum CodingKeys: String, CodingKey {
        case id, question, category, chapter, type, difficulty, answer, options
        case correctAnswers, correctOrder, requiredKeywords, explanation
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        if let value = try? c.decode(String.self, forKey: .id) { id = value }
        else if let value = try? c.decode(Int64.self, forKey: .id) { id = String(value) }
        else { id = UUID().uuidString }
        question = try c.decodeIfPresent(String.self, forKey: .question) ?? ""
        category = try c.decodeIfPresent(String.self, forKey: .category) ?? "未分類"
        chapter = try c.decodeIfPresent(String.self, forKey: .chapter)
        type = try c.decodeIfPresent(String.self, forKey: .type) ?? "written"
        difficulty = try c.decodeIfPresent(String.self, forKey: .difficulty) ?? "normal"
        answer = try c.decodeIfPresent(String.self, forKey: .answer)
        options = try c.decodeIfPresent([String].self, forKey: .options)
        correctAnswers = try c.decodeIfPresent([Int].self, forKey: .correctAnswers)
        correctOrder = try c.decodeIfPresent([String].self, forKey: .correctOrder)
        requiredKeywords = try c.decodeIfPresent([String].self, forKey: .requiredKeywords)
        explanation = try c.decodeIfPresent(String.self, forKey: .explanation)
    }

    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(question, forKey: .question)
        try c.encode(category, forKey: .category)
        try c.encodeIfPresent(chapter, forKey: .chapter)
        try c.encode(type, forKey: .type)
        try c.encode(difficulty, forKey: .difficulty)
        try c.encodeIfPresent(answer, forKey: .answer)
        try c.encodeIfPresent(options, forKey: .options)
        try c.encodeIfPresent(correctAnswers, forKey: .correctAnswers)
        try c.encodeIfPresent(correctOrder, forKey: .correctOrder)
        try c.encodeIfPresent(requiredKeywords, forKey: .requiredKeywords)
        try c.encodeIfPresent(explanation, forKey: .explanation)
    }

    init(question: String, category: String, chapter: String, answer: String,
         explanation: String, difficulty: String = "normal") {
        self.id = UUID().uuidString
        self.question = question
        self.category = category
        self.chapter = chapter.isEmpty ? nil : chapter
        self.type = "written"
        self.difficulty = difficulty
        self.answer = answer
        self.options = []
        self.correctAnswers = []
        self.correctOrder = nil
        self.requiredKeywords = []
        self.explanation = explanation
    }
}

struct QuestionRow: Decodable, Identifiable {
    let id: String
    let questionData: StudyQuestion
    enum CodingKeys: String, CodingKey { case id; case questionData = "question_data" }
}

struct StudySettings: Decodable {
    let dailyGoal: Int
    enum CodingKeys: String, CodingKey { case dailyGoal = "daily_goal" }
}

struct NativeChatMessage: Decodable, Identifiable {
    let id: String
    let role: String
    let content: String
    let createdAt: String?

    enum CodingKeys: String, CodingKey {
        case id, role, content
        case createdAt = "created_at"
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        if let stringID = try? container.decode(String.self, forKey: .id) {
            id = stringID
        } else if let integerID = try? container.decode(Int64.self, forKey: .id) {
            id = String(integerID)
        } else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container,
                debugDescription: "chat_messages.id must be a string or integer")
        }
        role = try container.decode(String.self, forKey: .role)
        content = try container.decode(String.self, forKey: .content)
        createdAt = try container.decodeIfPresent(String.self, forKey: .createdAt)
    }
}

struct NativeStudyRecord: Decodable {
    let isCorrect: Bool
    enum CodingKeys: String, CodingKey { case isCorrect = "is_correct" }
}
struct AssistantReply: Decodable {
    let success: Bool?
    let answer: String?
    let error: String?
}

struct NativeQuestionProgress: Decodable, Identifiable {
    var id: String { questionID }
    let questionID: String
    let wrongCount: Int
    let weaknessScore: Double
    let consecutiveCorrect: Int
    let mastered: Bool
    let manualReview: Bool
    enum CodingKeys: String, CodingKey {
        case questionID = "question_id"
        case wrongCount = "wrong_count"
        case weaknessScore = "weakness_score"
        case consecutiveCorrect = "consecutive_correct"
        case mastered
        case manualReview = "manual_review"
    }
}

struct GeneratedQuestionResponse: Decodable {
    let success: Bool?
    let questions: [StudyQuestion]?
    let error: String?
}

struct NativeAIReport: Decodable, Identifiable {
    let id: String
    let phrase: String
    let senderEmail: String?
    let createdAt: String
    enum CodingKeys: String, CodingKey {
        case id, phrase
        case senderEmail = "sender_email"
        case createdAt = "created_at"
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        if let stringID = try? c.decode(String.self, forKey: .id) { id = stringID }
        else if let numericID = try? c.decode(Int64.self, forKey: .id) { id = String(numericID) }
        else { throw DecodingError.dataCorruptedError(forKey: .id, in: c, debugDescription: "AI report id must be a string or integer") }
        phrase = try c.decodeIfPresent(String.self, forKey: .phrase) ?? ""
        senderEmail = try c.decodeIfPresent(String.self, forKey: .senderEmail)
        createdAt = try c.decodeIfPresent(String.self, forKey: .createdAt) ?? ""
    }
}

struct NativeGeminiUsageSummary: Decodable {
    let limits: Limits?
    let today: Window?
    let minute: Window?
    let providers: [Provider]?
    let features: [Feature]?
    let updatedAt: String?
    enum CodingKeys: String, CodingKey { case limits, today, minute, providers, features; case updatedAt = "updated_at" }

    struct Limits: Decodable {
        let appRPM: Int?
        let providerRPM: Int?
        let appTPM: Int?
        let providerTPM: Int?
        let appRPD: Int?
        let providerRPD: Int?
        enum CodingKeys: String, CodingKey {
            case appRPM = "app_rpm", providerRPM = "provider_rpm"
            case appTPM = "app_tpm", providerTPM = "provider_tpm"
            case appRPD = "app_rpd", providerRPD = "provider_rpd"
        }
    }
    struct Window: Decodable {
        let requests: Int?
        let inputTokens: Int?
        let tpmRemaining: Int?
        let success: Int?
        let errors: Int?
        let blocked: Int?
        enum CodingKeys: String, CodingKey {
            case requests, success, errors, blocked
            case inputTokens = "input_tokens"
            case tpmRemaining = "tpm_remaining"
        }
    }
    struct Provider: Decodable {
        let provider: String
        let requests: Int?
        let success: Int?
        let errors: Int?
        let blocked: Int?
    }
    struct Feature: Decodable {
        let feature: String
        let requests: Int?
        let success: Int?
        let errors: Int?
    }
}

struct NativeImprovementObservation: Decodable, Identifiable {
    let id: String
    let signalType: String
    let priority: String
    let title: String
    let summary: String
    let status: String
    let createdAt: String
    enum CodingKeys: String, CodingKey {
        case id, priority, title, summary, status
        case signalType = "signal_type"
        case createdAt = "created_at"
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        if let value = try? c.decode(String.self, forKey: .id) { id = value }
        else if let value = try? c.decode(Int64.self, forKey: .id) { id = String(value) }
        else { id = UUID().uuidString }
        signalType = try c.decodeIfPresent(String.self, forKey: .signalType) ?? "unknown"
        priority = try c.decodeIfPresent(String.self, forKey: .priority) ?? "normal"
        title = try c.decodeIfPresent(String.self, forKey: .title) ?? ""
        summary = try c.decodeIfPresent(String.self, forKey: .summary) ?? ""
        status = try c.decodeIfPresent(String.self, forKey: .status) ?? "open"
        createdAt = try c.decodeIfPresent(String.self, forKey: .createdAt) ?? ""
    }
}

struct NativeImprovementProposal: Decodable, Identifiable {
    let id: String
    let signalType: String
    let title: String
    let priority: String
    let impactScore: Int
    let confidence: String
    let riskLevel: String
    let riskReason: String
    let targetFiles: [String]
    let summary: String
    let implementationPlan: [String]
    let testPlan: [String]
    let codeGenerationPrompt: String
    let status: String
    let createdAt: String
    enum CodingKeys: String, CodingKey {
        case id, title, priority, confidence, summary, status
        case signalType = "signal_type"
        case impactScore = "impact_score"
        case riskLevel = "risk_level"
        case riskReason = "risk_reason"
        case targetFiles = "target_files"
        case implementationPlan = "implementation_plan"
        case testPlan = "test_plan"
        case codeGenerationPrompt = "code_generation_prompt"
        case createdAt = "created_at"
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        if let value = try? c.decode(String.self, forKey: .id) { id = value }
        else if let value = try? c.decode(Int64.self, forKey: .id) { id = String(value) }
        else { id = UUID().uuidString }
        signalType = try c.decodeIfPresent(String.self, forKey: .signalType) ?? "unknown"
        title = try c.decodeIfPresent(String.self, forKey: .title) ?? ""
        priority = try c.decodeIfPresent(String.self, forKey: .priority) ?? "normal"
        impactScore = try c.decodeIfPresent(Int.self, forKey: .impactScore) ?? 0
        confidence = try c.decodeIfPresent(String.self, forKey: .confidence) ?? "low"
        riskLevel = try c.decodeIfPresent(String.self, forKey: .riskLevel) ?? "low"
        riskReason = try c.decodeIfPresent(String.self, forKey: .riskReason) ?? ""
        targetFiles = try c.decodeIfPresent([String].self, forKey: .targetFiles) ?? []
        summary = try c.decodeIfPresent(String.self, forKey: .summary) ?? ""
        implementationPlan = try c.decodeIfPresent([String].self, forKey: .implementationPlan) ?? []
        testPlan = try c.decodeIfPresent([String].self, forKey: .testPlan) ?? []
        codeGenerationPrompt = try c.decodeIfPresent(String.self, forKey: .codeGenerationPrompt) ?? ""
        status = try c.decodeIfPresent(String.self, forKey: .status) ?? "draft"
        createdAt = try c.decodeIfPresent(String.self, forKey: .createdAt) ?? ""
    }
}
