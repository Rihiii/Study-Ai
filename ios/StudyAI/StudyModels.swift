import Foundation

struct StudyQuestion: Identifiable, Codable, Hashable {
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
    var keywordAliases: [String: [String]]?
    var explanation: String?
    var templateId: String?

    enum CodingKeys: String, CodingKey {
        case id, question, category, chapter, type, difficulty, answer, options
        case correctAnswers = "correct_answers"
        case correctOrder = "correct_order"
        case requiredKeywords = "required_keywords"
        case keywordAliases = "keyword_aliases"
        case explanation
        case templateId = "template_id"
    }

    init(id: String = UUID().uuidString, question: String, category: String,
         chapter: String? = nil, type: String = "written", difficulty: String = "normal",
         answer: String? = nil, options: [String]? = nil, correctAnswers: [Int]? = nil,
         correctOrder: [String]? = nil, requiredKeywords: [String]? = nil,
         keywordAliases: [String: [String]]? = nil, explanation: String? = nil,
         templateId: String? = nil) {
        self.id = id; self.question = question; self.category = category
        self.chapter = chapter; self.type = type; self.difficulty = difficulty
        self.answer = answer; self.options = options; self.correctAnswers = correctAnswers
        self.correctOrder = correctOrder; self.requiredKeywords = requiredKeywords
        self.keywordAliases = keywordAliases; self.explanation = explanation
        self.templateId = templateId
    }
}

struct QuestionProgress: Codable, Identifiable {
    var id: String { questionID }
    var questionID: String
    var wrongCount: Int
    var weaknessScore: Double
    var consecutiveCorrect: Int
    var mastered: Bool
    var manualReview: Bool
    var lastAnsweredAt: Date?
    var lastAskedAt: Date?

    enum CodingKeys: String, CodingKey {
        case questionID = "question_id"
        case wrongCount = "wrong_count"
        case weaknessScore = "weakness_score"
        case consecutiveCorrect = "consecutive_correct"
        case mastered
        case manualReview = "manual_review"
        case lastAnsweredAt = "last_answered_at"
        case lastAskedAt = "last_asked_at"
    }
}

struct StudyRecord: Codable, Identifiable {
    var id: String
    var questionID: String
    var isCorrect: Bool
    var answeredAt: Date

    enum CodingKeys: String, CodingKey {
        case id
        case questionID = "question_id"
        case isCorrect = "is_correct"
        case answeredAt = "created_at"
    }
}

struct StudySettings: Codable {
    var dailyGoal: Int
    enum CodingKeys: String, CodingKey { case dailyGoal = "daily_goal" }
}
