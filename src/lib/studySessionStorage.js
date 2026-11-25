const STORAGE_VERSION = 1;
const MAX_SESSION_BYTES = 1_500_000;

function storageKey(userId) {
  return "studyai:study-session:" + String(userId || "");
}

export function loadStudySession(userId) {
  if (!userId || typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (saved?.version !== STORAGE_VERSION) return null;
    if (!["study", "result"].includes(saved.phase)) return null;
    if (!Array.isArray(saved.pool) || saved.pool.length === 0 || saved.pool.length > 300) return null;
    if (!Number.isInteger(saved.index) || saved.index < 0 || saved.index >= saved.pool.length) return null;
    if (!Array.isArray(saved.results) || saved.results.length > saved.pool.length) return null;
    return {
      phase: saved.phase,
      pool: saved.pool,
      index: saved.index,
      count: Math.max(5, Math.min(300, Number(saved.count) || 20)),
      weakOnly: Boolean(saved.weakOnly),
      subjectFilter: String(saved.subjectFilter || "all"),
      chapterFilter: String(saved.chapterFilter || "all"),
      difficultyFilter: String(saved.difficultyFilter || "all"),
      answer: String(saved.answer || ""),
      selectedOptions: Array.isArray(saved.selectedOptions) ? saved.selectedOptions.map(String) : [],
      orderingOptions: Array.isArray(saved.orderingOptions) ? saved.orderingOptions : [],
      result: saved.result && typeof saved.result === "object" ? saved.result : null,
      results: saved.results
    };
  } catch {
    return null;
  }
}

export function saveStudySession(userId, session) {
  if (!userId || typeof localStorage === "undefined") return false;
  try {
    const raw = JSON.stringify({ version: STORAGE_VERSION, ...session });
    if (raw.length > MAX_SESSION_BYTES) return false;
    localStorage.setItem(storageKey(userId), raw);
    return true;
  } catch {
    return false;
  }
}

export function clearStudySession(userId) {
  if (!userId || typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(storageKey(userId));
  } catch {
    // Private browsing or storage quota restrictions must not interrupt a study session.
  }
}
