import Foundation

struct StudyQuestion: Identifiable, Decodable, Hashable {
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
    var requiredKeywords: [String]?
    var explanation: String?

    enum CodingKeys: String, CodingKey {
        case id, question, category, chapter, type, difficulty, answer, options
        case correctAnswers, requiredKeywords, explanation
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
        requiredKeywords = try c.decodeIfPresent([String].self, forKey: .requiredKeywords)
        explanation = try c.decodeIfPresent(String.self, forKey: .explanation)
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
