import { useRef, useState } from "react";
import { generateQuestionDrafts } from "./lib/aiRepository.js";
import { saveQuestions } from "./lib/studyRepository.js";
import "./AIQuestionGenerator.css";

const SUBJECTS = ["現代の国語", "言語文化", "英コミュ", "論評", "数1", "数A", "生物", "物理", "地理", "歴史", "情報"];
const ACCEPTED_TEXT = new Set(["txt", "md", "csv"]);
const ACCEPTED_BINARY = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

function extensionOf(name) {
  return String(name || "").split(".").pop()?.toLowerCase() || "";
}

function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(file.name + " を読み込めませんでした。"));
    reader.onload = () => {
      const value = String(reader.result || "");
      const comma = value.indexOf(",");
      if (comma < 0) reject(new Error(file.name + " のデータ形式を確認できません。"));
      else resolve(value.slice(comma + 1));
    };
    reader.readAsDataURL(file);
  });
}

export default function AIQuestionGenerator({ userId, onBack }) {
  const fileInputRef = useRef(null);
  const [subject, setSubject] = useState("生物");
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState("3");
  const [sourceText, setSourceText] = useState("");
  const [files, setFiles] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [provider, setProvider] = useState("");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function handleFiles(event) {
    const next = Array.from(event.target.files || []);
    event.target.value = "";
    if (next.length > 3) {
      setError("添付できるファイルは最大3つです。");
      return;
    }
    const invalid = next.find(file => {
      const ext = extensionOf(file.name);
      return !ACCEPTED_TEXT.has(ext) && !ACCEPTED_BINARY.has(file.type);
    });
    if (invalid) {
      setError(invalid.name + " は対応していない形式です。画像・PDF・TXT・MD・CSVを選択してください。");
      return;
    }
    setFiles(next);
    setError("");
    setNotice("");
  }

  async function prepareSources() {
    const textParts = [];
    let totalText = sourceText.trim();
    if (totalText) textParts.push(totalText);
    const binaryFiles = [];
    for (const file of files) {
      const ext = extensionOf(file.name);
      if (ACCEPTED_TEXT.has(ext)) {
        if (file.size > 100 * 1024) throw new Error(file.name + " は100KB以下にしてください。");
        textParts.push("\n【" + file.name + "】\n" + await file.text());
        continue;
      }
      if (!ACCEPTED_BINARY.has(file.type)) throw new Error(file.name + " の形式を確認してください。");
      const base64 = await readAsBase64(file);
      const maxEncoded = file.type === "application/pdf" ? 7000000 : 850000;
      if (base64.length > maxEncoded) {
        throw new Error(file.type === "application/pdf"
          ? file.name + " は5MB以下のPDFにしてください。"
          : file.name + " は約600KB以下の画像にしてください。");
      }
      binaryFiles.push({ name: file.name, mimeType: file.type, data: base64 });
    }
    totalText = textParts.join("\n").slice(0, 12000);
    if (totalText.length > 12000) throw new Error("資料テキストは合計12,000文字以内にしてください。");
    const totalEncoded = binaryFiles.reduce((sum, file) => sum + file.data.length, 0);
    if (totalEncoded > 7500000) throw new Error("画像・PDFの合計サイズが大きすぎます。ファイルを減らしてください。");
    return { sourceText: totalText, files: binaryFiles };
  }

  async function generate(event) {
    event.preventDefault();
    if (generating || saving) return;
    setGenerating(true);
    setError("");
    setNotice("");
    setDrafts([]);
    setSelected([]);
    try {
      const sources = await prepareSources();
      const result = await generateQuestionDrafts({
        subject,
        topic: topic.trim(),
        count: Number(count),
        sourceText: sources.sourceText,
        files: sources.files
      });
      setDrafts(result.questions);
      setSelected(result.questions.map((_, index) => index));
      setProvider(result.generatedBy || "AI");
      if (result.topic && !topic.trim()) setTopic(result.topic);
      if (result.questions.length < Number(count)) {
        setNotice("資料から確実に作成できた " + result.questions.length + " 問を表示しています。");
      }
    } catch (err) {
      setError(err?.message || "AI問題を生成できませんでした。");
    } finally {
      setGenerating(false);
    }
  }

  async function saveSelected() {
    if (!selected.length || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    const selectedDrafts = selected.map(index => drafts[index]).filter(Boolean);
    const questionDataList = selectedDrafts.map(item => ({
      id: crypto.randomUUID(),
      category: subject,
      chapter: topic.trim() || item.topic || "",
      type: "written",
      difficulty: item.difficulty === "basic" ? "easy" : item.difficulty === "advanced" ? "hard" : "normal",
      question: item.question,
      answer: item.answer,
      correctAnswer: item.answer,
      explanation: item.explanation || "",
      requiredKeywords: Array.isArray(item.requiredKeywords) ? item.requiredKeywords : [],
      keywordAliases: item.keywordAliases && typeof item.keywordAliases === "object" ? item.keywordAliases : {},
      source: "StudyAI AI question generation"
    }));
    try {
      await saveQuestions({ userId, questionDataList });
      setNotice(selectedDrafts.length + "問を問題集に保存しました。");
      setDrafts([]);
      setSelected([]);
    } catch (err) {
      setError(err?.message || "生成した問題を保存できませんでした。");
    } finally {
      setSaving(false);
    }
  }

  return <div className="screen-content ai-generator-screen">
    <div className="ai-generator-heading">
      <button type="button" className="ai-generator-back" onClick={onBack}>← ホームへ戻る</button>
      <p className="eyebrow">AI QUESTION STUDIO</p>
      <h1>AI問題生成</h1>
      <p className="muted">教科・単元や資料をもとに、復習用の問題を作成します。</p>
    </div>

    <form className="ai-generator-form" onSubmit={generate}>
      <label>教科
        <select value={subject} onChange={event => setSubject(event.target.value)}>
          {SUBJECTS.map(item => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <label>単元・テーマ（任意）
        <input value={topic} onChange={event => setTopic(event.target.value)} maxLength={80} placeholder="例：免疫、二次関数、明治維新" />
      </label>
      <label>生成する問題数
        <select value={count} onChange={event => setCount(event.target.value)}>
          <option value="3">3問</option><option value="4">4問</option><option value="5">5問</option>
        </select>
      </label>
      <label>資料のテキスト（任意）
        <textarea value={sourceText} onChange={event => setSourceText(event.target.value)} rows={5} maxLength={12000} placeholder="教科書・ノートの要点などを貼り付けてください。資料がない場合は教科と単元をもとに生成します。" />
        <small className="ai-generator-counter">{sourceText.length.toLocaleString()} / 12,000文字</small>
      </label>
      <div className="ai-generator-file-field">
        <span className="ai-generator-field-label">写真・PDF・テキストファイル（最大3つ）</span>
        <button type="button" className="ai-generator-file-button" onClick={() => fileInputRef.current?.click()}>ファイルを選択</button>
        <input ref={fileInputRef} className="ai-generator-file-input" type="file" multiple accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.md,.csv,image/jpeg,image/png,image/webp,application/pdf,text/plain,text/csv" onChange={handleFiles} />
        {files.length > 0 && <ul className="ai-generator-file-list">{files.map(file => <li key={file.name}>{file.name}<small>{(file.size / 1024).toFixed(0)} KB</small></li>)}</ul>}
        <small className="ai-generator-note">画像は約600KB以下、PDFは5MB以下です。TXT・MD・CSVはテキストとして読み込みます。</small>
      </div>
      <button className="primary-button ai-generator-submit" disabled={generating || saving}>
        {generating ? "資料を読み取り、問題を作成中..." : "AIで問題を生成する"}
      </button>
    </form>

    {error && <p className="inline-error" role="alert">{error}</p>}
    {notice && <p className="ai-generator-notice" role="status">{notice}</p>}

    {drafts.length > 0 && <section className="ai-generator-results">
      <div className="ai-generator-results-heading">
        <div><p className="eyebrow">GENERATED QUESTIONS</p><h2>生成結果：{drafts.length}問</h2><small>生成AI：{provider}</small></div>
        <button type="button" onClick={() => setSelected(selected.length === drafts.length ? [] : drafts.map((_, index) => index))}>{selected.length === drafts.length ? "選択解除" : "すべて選択"}</button>
      </div>
      {drafts.map((item, index) => <article className="ai-generated-question" key={index}>
        <label className="ai-generated-select"><input type="checkbox" checked={selected.includes(index)} onChange={() => setSelected(current => current.includes(index) ? current.filter(value => value !== index) : [...current, index])} /><span>問題 {index + 1}</span></label>
        <h3>{item.question}</h3>
        <div className="ai-generated-answer"><strong>模範解答</strong><p>{item.answer}</p></div>
        {item.explanation && <div className="ai-generated-explanation"><strong>解説</strong><p>{item.explanation}</p></div>}
        {item.requiredKeywords?.length > 0 && <small className="ai-generated-keywords">採点キーワード：{item.requiredKeywords.join("・")}</small>}
      </article>)}
      <div className="ai-generator-save-bar">
        <span>{selected.length}問を選択中</span>
        <button type="button" onClick={saveSelected} disabled={!selected.length || saving}>{saving ? "保存中..." : "選択した問題を保存"}</button>
      </div>
    </section>}
  </div>;
}
