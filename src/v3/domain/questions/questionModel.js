const QUESTION_TYPES = new Set(["written", "explain", "single", "multiple", "ordering"]);
const DIFFICULTIES = new Set(["easy", "normal", "hard"]);

const text = (value) => (typeof value === "string" ? value.trim() : "");

export function normalizeQuestion(input = {}) {
  const type = QUESTION_TYPES.has(input.type) ? input.type : "written";
  const options = Array.isArray(input.options) ? input.options.map(text) : [];
  const correctAnswers = Array.isArray(input.correctAnswers)
    ? [...new Set(input.correctAnswers.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < options.length))]
    : [];
  const requiredKeywords = Array.isArray(input.requiredKeywords)
    ? input.requiredKeywords.map(text).filter(Boolean)
    : [];
  const images = Array.isArray(input.images)
    ? input.images.filter((item) => item && typeof item === "object").map((item) => ({
        url: text(item.url || item.src),
        caption: text(item.caption),
        alt: text(item.alt)
      })).filter((item) => item.url)
    : [];

  return {
    ...input,
    id: input.id ?? null,
    cloudId: input.cloudId ?? null,
    templateId: text(input.templateId) || null,
    question: text(input.question || input.text),
    category: text(input.category),
    chapter: text(input.chapter),
    type,
    difficulty: DIFFICULTIES.has(input.difficulty) ? input.difficulty : "normal",
    answer: text(input.answer),
    options,
    correctAnswers,
    correctOrder: Array.isArray(input.correctOrder) ? input.correctOrder.map(Number).filter(Number.isInteger) : [],
    requiredKeywords,
    keywordAliases: input.keywordAliases && typeof input.keywordAliases === "object" ? input.keywordAliases : {},
    explanation: text(input.explanation),
    unit: text(input.unit),
    images,
    imageUrl: text(input.imageUrl),
    imageCaption: text(input.imageCaption)
  };
}

export function validateQuestion(input) {
  const question = normalizeQuestion(input);
  const errors = [];
  if (!question.question) errors.push("問題文を入力してください。");
  if (!question.category) errors.push("教科を選択してください。");
  if (question.type === "written" && !question.answer) errors.push("答えを入力してください。");
  if (question.type === "explain") {
    if (!question.answer) errors.push("模範解答を入力してください。");
    if (question.requiredKeywords.length === 0) errors.push("必須キーワードを1つ以上設定してください。");
  }
  if (["single", "multiple", "ordering"].includes(question.type)) {
    if (question.options.length < 2 || question.options.some((option) => !option)) {
      errors.push("選択肢を2つ以上、すべて入力してください。");
    }
    if (question.correctAnswers.length === 0) errors.push("正解を1つ以上指定してください。");
    if (question.type === "single" && question.correctAnswers.length !== 1) {
      errors.push("単一選択の正解は1つだけ指定してください。");
    }
  }
  if (question.type === "ordering" && question.correctOrder.length === 0) {
    errors.push("並べ替えの正しい順序を設定してください。");
  }
  return { valid: errors.length === 0, errors, question };
}

export function toQuestionRecord(question) {
  const { cloudId, ...questionData } = normalizeQuestion(question);
  return questionData;
}

export const QUESTION_TYPES_LIST = Object.freeze([...QUESTION_TYPES]);
export const DIFFICULTIES_LIST = Object.freeze([...DIFFICULTIES]);
