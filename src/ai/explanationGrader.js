// StudyAI explanation-answer grading (pure JavaScript; no external AI).
const normalize = (value) => String(value ?? '')
  .normalize('NFKC')
  .toLowerCase()
  .replace(/[\\s　、。.,，．・:：;；!！?？「」『』（）()【】]/g, '');

export function gradeExplanationAnswer(question, userAnswer) {
  const answer = normalize(userAnswer);
  const required = Array.isArray(question?.requiredKeywords)
    ? question.requiredKeywords
    : [];
  const aliases = question?.keywordAliases && typeof question.keywordAliases === 'object'
    ? question.keywordAliases
    : {};

  const missingKeywords = required.filter((item) => {
    const keyword = typeof item === 'string' ? item : item?.keyword;
    if (!keyword) return false;
    const candidates = [keyword, ...(Array.isArray(aliases[keyword]) ? aliases[keyword] : [])];
    return !candidates.some((candidate) => {
      const normalized = normalize(candidate);
      return normalized && answer.includes(normalized);
    });
  }).map((item) => typeof item === 'string' ? item : item.keyword);

  return {
    isCorrect: answer.length > 0 && required.length > 0 && missingKeywords.length === 0,
    missingKeywords,
    reason: missingKeywords.length
      ? missingKeywords.map((keyword) => `${keyword}について一切触れていなかったため。`).join(' ')
      : '',
    checkedKeywords: required.length,
  };
}
