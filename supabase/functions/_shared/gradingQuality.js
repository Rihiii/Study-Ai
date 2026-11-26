export function normalizeGradingText(value) {
  return String(value ?? "").normalize("NFKC").toLowerCase()
    .replace(/[\\s、。，．・「」『』（）()［］\\[\\]{}:：;；!！?？]/g, "");
}

export function inspectGradeQuality(grade, input) {
  const reasons = [];
  const score = Number(grade?.score);
  const answer = normalizeGradingText(input?.studentAnswer);
  const reference = normalizeGradingText(input?.referenceAnswer);
  const correct = grade?.correct === true;
  const missingPoints = Array.isArray(grade?.missingPoints) ? grade.missingPoints : [];
  const feedback = String(grade?.feedback ?? "").trim();

  if (typeof grade?.correct !== "boolean") reasons.push("invalid_correct_type");
  if (!Number.isFinite(score) || score < 0 || score > 100) reasons.push("score_out_of_range");
  if (typeof grade?.correct === "boolean" && Number.isFinite(score)) {
    if (correct && score < 80) reasons.push("correct_score_conflict");
    if (!correct && score >= 80) reasons.push("incorrect_score_conflict");
  }
  if (!feedback) reasons.push("missing_feedback");
  if (correct && score >= 90 && missingPoints.length > 0) reasons.push("high_score_with_missing_points");
  if (!correct && answer && reference && answer === reference) reasons.push("exact_reference_match_marked_incorrect");

  const keywords = Array.isArray(input?.requiredKeywords) ? input.requiredKeywords.map(normalizeGradingText).filter(Boolean) : [];
  if (!correct && keywords.length > 0 && keywords.every(keyword => answer.includes(keyword))) {
    reasons.push("all_required_keywords_present_but_marked_incorrect");
  }
  return { suspicious: reasons.length > 0, reasons: [...new Set(reasons)] };
}
