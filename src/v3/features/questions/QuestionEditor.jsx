import React, { useMemo, useState } from "react";
import { validateQuestion } from "../../domain/questions/questionModel.js";

const SUBJECTS = ["現代の国語", "言語文化", "英コミュ", "論評", "数1", "数A", "生物", "物理", "地理", "歴史", "情報"];

export default function QuestionEditor({ initialValue = {}, onSave, onCancel, saving = false }) {
  const [form, setForm] = useState(() => ({
    question: initialValue.question ?? "",
    category: initialValue.category ?? "",
    chapter: initialValue.chapter ?? "",
    type: initialValue.type ?? "written",
    difficulty: initialValue.difficulty ?? "normal",
    answer: initialValue.answer ?? "",
    options: initialValue.options?.length ? [...initialValue.options] : ["", "", "", ""],
    correctAnswers: initialValue.correctAnswers ?? [],
    correctOrder: initialValue.correctOrder ?? [],
    requiredKeywords: initialValue.requiredKeywords ?? [],
    explanation: initialValue.explanation ?? "",
    images: initialValue.images ?? []
  }));
  const [error, setError] = useState("");
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const toggleCorrect = (index) => setForm((current) => {
    const has = current.correctAnswers.includes(index);
    const next = has ? current.correctAnswers.filter((item) => item !== index)
      : current.type === "single" ? [index] : [...current.correctAnswers, index];
    return { ...current, correctAnswers: next };
  });
  const validation = useMemo(() => validateQuestion(form), [form]);

  async function submit(event) {
    event.preventDefault();
    if (!validation.valid) { setError(validation.errors.join("\n")); return; }
    setError("");
    try { await onSave?.(validation.question); }
    catch (cause) { setError(cause?.message || "保存に失敗しました。"); }
  }

  return (
    <form className="v3-question-editor" onSubmit={submit}>
      <label>問題文<textarea required value={form.question} onChange={(e) => update("question", e.target.value)} rows={4} /></label>
      <div className="v3-editor-grid">
        <label>教科<select value={form.category} onChange={(e) => update("category", e.target.value)}><option value="">選択してください</option>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>章<input value={form.chapter} onChange={(e) => update("chapter", e.target.value)} placeholder="例：免疫" /></label>
      </div>
      <div className="v3-editor-grid">
        <label>形式<select value={form.type} onChange={(e) => update("type", e.target.value)}><option value="written">記述</option><option value="explain">説明せよ</option><option value="single">単一選択</option><option value="multiple">複数選択</option><option value="ordering">並べ替え</option></select></label>
        <label>難易度<select value={form.difficulty} onChange={(e) => update("difficulty", e.target.value)}><option value="easy">簡単</option><option value="normal">普通</option><option value="hard">難しい</option></select></label>
      </div>
      {["written", "explain"].includes(form.type) ? <label>{form.type === "explain" ? "模範解答" : "答え"}<textarea value={form.answer} onChange={(e) => update("answer", e.target.value)} rows={3} /></label> : null}
      {form.type === "explain" ? <label>必須キーワード（改行区切り）<textarea value={form.requiredKeywords.join("\n")} onChange={(e) => update("requiredKeywords", e.target.value.split(/[\n,、]/).map((s) => s.trim()).filter(Boolean))} rows={3} /></label> : null}
      {["single", "multiple", "ordering"].includes(form.type) ? <fieldset><legend>選択肢と正解</legend>{form.options.map((option, index) => <div className="v3-option-row" key={index}><input aria-label={`選択肢${index + 1}`} value={option} onChange={(e) => update("options", form.options.map((item, i) => i === index ? e.target.value : item))} /><label><input type="checkbox" checked={form.correctAnswers.includes(index)} onChange={() => toggleCorrect(index)} />正解</label><button type="button" disabled={form.options.length <= 2} onClick={() => setForm((current) => ({ ...current, options: current.options.filter((_, i) => i !== index), correctAnswers: current.correctAnswers.filter((i) => i !== index).map((i) => i > index ? i - 1 : i), correctOrder: current.correctOrder.filter((i) => i !== index).map((i) => i > index ? i - 1 : i) }))}>削除</button></div>)}<button type="button" onClick={() => update("options", [...form.options, ""])}>選択肢を追加</button>{form.type === "ordering" ? <div><p>正しい順番を上から選んでください。</p>{form.options.map((option, index) => <div className="v3-option-row" key={index}><span>{form.correctOrder.indexOf(index) + 1 || "—"}. {option || `選択肢${index + 1}`}</span><button type="button" disabled={form.correctOrder.includes(index)} onClick={() => update("correctOrder", [...form.correctOrder, index])}>順番に追加</button></div>)}<button type="button" onClick={() => update("correctOrder", [])}>順番をリセット</button></div> : null}</fieldset> : null}
      <label>解説<textarea value={form.explanation} onChange={(e) => update("explanation", e.target.value)} rows={3} /></label>
      {error ? <p role="alert" className="v3-form-error">{error}</p> : null}
      <div className="v3-editor-actions"><button type="button" onClick={onCancel}>キャンセル</button><button type="submit" disabled={saving || !validation.valid}>{saving ? "保存中…" : "保存する"}</button></div>
    </form>
  );
}
