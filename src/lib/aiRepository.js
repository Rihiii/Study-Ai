import { supabase } from "./supabase.js";

function requireClient() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

function getFunctionError(error, data, fallbackMessage) {
  const serverMessage = data && typeof data.error === "string" ? data.error : "";
  const contextMessage = error?.context?.message || error?.message || "";
  return new Error(serverMessage || contextMessage || fallbackMessage);
}

async function invokeStudyAI(functionName, body, fallbackMessage) {
  const client = requireClient();
  const { data, error } = await client.functions.invoke(functionName, { body });
  if (error) throw getFunctionError(error, data, fallbackMessage);
  if (!data || data.success !== true) {
    throw getFunctionError(null, data, fallbackMessage);
  }
  return data;
}

export async function sendTutorMessage({ message, conversation = [], studyContext = null }) {
  const text = String(message || "").trim();
  if (!text) throw new Error("メッセージを入力してください。");
  if (text.length > 5000) throw new Error("メッセージは5,000文字以内で入力してください。");

  const safeConversation = Array.isArray(conversation)
    ? conversation.slice(-6).map(item => ({
      role: item?.role === "assistant" ? "assistant" : "user",
      text: String(item?.text || "").slice(0, 5000)
    }))
    : [];

  const data = await invokeStudyAI(
    "studyai-chat",
    {
      message: text,
      conversation: safeConversation,
      studyContext: studyContext && typeof studyContext === "object" ? {
        question: String(studyContext.question || "").slice(0, 3000),
        referenceAnswer: String(studyContext.referenceAnswer || "").slice(0, 2000),
        explanation: String(studyContext.explanation || "").slice(0, 2000),
        studentAnswer: String(studyContext.studentAnswer || "").slice(0, 2000),
        questionType: String(studyContext.questionType || "written").slice(0, 40),
        questionNumber: Math.max(0, Math.min(300, Number(studyContext.questionNumber) || 0)),
        totalQuestions: Math.max(0, Math.min(300, Number(studyContext.totalQuestions) || 0))
      } : null
    },
    "AIから回答を受け取れませんでした。"
  );

  if (typeof data.answer !== "string" || !data.answer.trim()) {
    throw new Error("AIから有効な回答を受け取れませんでした。");
  }

  return {
    answer: data.answer.trim(),
    provider: String(data.generatedBy || data.provider || "AI").toLowerCase()
  };
}

export async function gradeWrittenAnswer(payload) {
  const question = String(payload?.question || "").trim();
  const studentAnswer = String(payload?.studentAnswer || "").trim();
  if (!question || !studentAnswer) throw new Error("問題文と回答を入力してください。");

  const data = await invokeStudyAI(
    "studyai-grade-answer",
    {
      question,
      studentAnswer,
      referenceAnswer: String(payload?.referenceAnswer || ""),
      explanation: String(payload?.explanation || ""),
      requiredKeywords: Array.isArray(payload?.requiredKeywords)
        ? payload.requiredKeywords.map(String).slice(0, 30)
        : []
    },
    "AI採点結果を取得できませんでした。"
  );

  if (typeof data.correct !== "boolean") {
    throw new Error("AI採点結果の形式が正しくありません。");
  }

  return {
    correct: data.correct,
    score: Number.isFinite(Number(data.score)) ? Math.max(0, Math.min(100, Number(data.score))) : (data.correct ? 100 : 0),
    feedback: String(data.feedback || ""),
    missingPoints: Array.isArray(data.missingPoints) ? data.missingPoints.map(String).slice(0, 8) : [],
    provider: String(data.provider || "gemini").toLowerCase(),
    fallbackUsed: String(data.provider || "gemini").toLowerCase() !== "gemini"
  };
}

export async function generateQuestionDrafts({ subject, topic = "", count = 3, sourceText = "", files = [] }) {
  const safeSubject = String(subject || "").trim().slice(0, 40);
  if (!safeSubject) throw new Error("教科を選択してください。");
  const safeCount = Math.max(1, Math.min(5, Math.round(Number(count) || 3)));
  const safeFiles = Array.isArray(files) ? files.slice(0, 3).map(file => ({
    name: String(file?.name || "添付ファイル").slice(0, 120),
    mimeType: String(file?.mimeType || ""),
    data: String(file?.data || "")
  })) : [];
  const data = await invokeStudyAI(
    "studyai-gemini-assistant",
    {
      mode: "generate_questions",
      subject: safeSubject,
      topic: String(topic || "").trim().slice(0, 80),
      count: safeCount,
      sourceText: String(sourceText || "").slice(0, 12000),
      files: safeFiles
    },
    "AI問題を生成できませんでした。"
  );

  if (!Array.isArray(data.questions)) {
    throw new Error("AIから問題データを受け取れませんでした。");
  }

  const questions = data.questions.map(item => {
    const question = String(item?.question || "").trim();
    const answer = String(item?.answer || "").trim();
    if (!question || !answer) return null;
    const rawDifficulty = String(item?.difficulty || "standard");
    const difficulty = rawDifficulty === "basic" ? "basic" : rawDifficulty === "advanced" ? "advanced" : "standard";
    const rawAliases = item?.keyword_aliases;
    const keywordAliases = rawAliases && typeof rawAliases === "object" && !Array.isArray(rawAliases)
      ? Object.fromEntries(Object.entries(rawAliases).slice(0, 12).map(([key, values]) => [
          String(key).slice(0, 60),
          Array.isArray(values) ? values.map(String).slice(0, 5) : []
        ]))
      : {};
    return {
      question: question.slice(0, 900),
      answer: answer.slice(0, 1200),
      explanation: String(item?.explanation || "").slice(0, 1400),
      requiredKeywords: Array.isArray(item?.required_keywords) ? item.required_keywords.map(String).slice(0, 12) : [],
      keywordAliases,
      difficulty
    };
  }).filter(Boolean).slice(0, safeCount);

  if (!questions.length) throw new Error("有効な問題が生成されませんでした。条件や資料を変えて再度お試しください。");
  return {
    subject: String(data.subject || safeSubject),
    topic: String(data.topic || topic || "").slice(0, 80),
    questions,
    generatedBy: String(data.generatedBy || "AI").toLowerCase()
  };
}

