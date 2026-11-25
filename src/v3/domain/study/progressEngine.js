const numberOrZero = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
};

export function createEmptyProgress(questionId) {
  return {
    question_id: String(questionId),
    wrong_count: 0,
    weakness_score: 0,
    consecutive_correct: 0,
    mastered: false,
    manual_review: false,
    last_answered_at: null,
    last_asked_at: null
  };
}

export function calculateProgressFromRecords(records = []) {
  const progress = {};
  for (const record of [...records].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))) {
    if (record.question_id == null) continue;
    const id = String(record.question_id);
    const item = progress[id] ?? createEmptyProgress(id);
    if (record.is_correct) {
      item.weakness_score = Math.max(0, item.weakness_score - 1);
      item.consecutive_correct += 1;
    } else {
      item.wrong_count += 1;
      item.weakness_score += 1;
      item.consecutive_correct = 0;
    }
    item.mastered = item.consecutive_correct >= 3;
    item.last_answered_at = record.created_at ?? item.last_answered_at;
    item.last_asked_at = record.created_at ?? item.last_asked_at;
    progress[id] = item;
  }
  return progress;
}

export function mergeProgress(reconstructed = {}, storedRows = []) {
  const merged = { ...reconstructed };
  for (const row of storedRows) {
    const id = String(row.question_id);
    merged[id] = { ...(merged[id] ?? createEmptyProgress(id)), ...row, question_id: id };
  }
  return merged;
}

export function rankWeakQuestions(questions = [], progressById = {}, limit = Infinity) {
  return questions
    .map((question) => {
      const id = String(question.cloudId ?? question.id ?? "");
      const progress = progressById[id] ?? createEmptyProgress(id);
      const score = numberOrZero(progress.weakness_score) * 10
        + numberOrZero(progress.wrong_count) * 3
        + (progress.manual_review ? 12 : 0)
        - numberOrZero(progress.consecutive_correct) * 2;
      return { question, progress, weaknessScore: Math.max(0, score) };
    })
    .filter((item) => item.weaknessScore > 0 || item.progress.manual_review)
    .sort((a, b) => b.weaknessScore - a.weaknessScore)
    .slice(0, limit);
}

export function prioritizeStudyQuestions(questions = [], progressById = {}, random = Math.random) {
  const decorated = questions.map((question, index) => {
    const id = String(question.cloudId ?? question.id ?? "");
    const progress = progressById[id] ?? createEmptyProgress(id);
    const weakness = numberOrZero(progress.weakness_score) * 10
      + numberOrZero(progress.wrong_count) * 3
      + (progress.manual_review ? 12 : 0)
      - numberOrZero(progress.consecutive_correct) * 2;
    return { question, index, weakness, randomKey: random() };
  });
  return decorated
    .sort((a, b) => b.weakness - a.weakness || a.randomKey - b.randomKey || a.index - b.index)
    .map((item) => item.question);
}
