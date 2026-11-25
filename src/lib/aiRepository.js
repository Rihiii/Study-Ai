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
