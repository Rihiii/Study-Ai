import { normalizeQuestion, validateQuestion } from "./questionModel.js";

export function getTemplateCategories(templates = []) {
  return ["すべて", ...new Set(templates.map((item) => String(item.category || "未分類")))];
}

export function isTemplateAdded(template, userQuestions = []) {
  const templateId = String(template?.id ?? "");
  return Boolean(templateId) && userQuestions.some((question) => String(question.templateId ?? "") === templateId);
}

export function prepareTemplateQuestion(template) {
  const sourceId = String(template?.id ?? "").trim();
  if (!sourceId) throw new Error("テンプレ問題のIDがありません。");
  const candidate = normalizeQuestion({
    ...template,
    id: null,
    cloudId: null,
    templateId: sourceId
  });
  const result = validateQuestion(candidate);
  if (!result.valid) throw new Error(result.errors.join("\n"));
  return result.question;
}

export function prepareTemplateBatch(templates, userQuestions = []) {
  const seen = new Set(userQuestions.map((item) => String(item.templateId ?? "")).filter(Boolean));
  const accepted = [];
  const skipped = [];
  for (const template of templates) {
    const id = String(template?.id ?? "");
    if (!id || seen.has(id)) {
      skipped.push({ id, reason: "already-added-or-invalid-id" });
      continue;
    }
    try {
      accepted.push(prepareTemplateQuestion(template));
      seen.add(id);
    } catch (error) {
      skipped.push({ id, reason: error.message });
    }
  }
  return { accepted, skipped };
}
