import { useEffect, useMemo, useState } from "react";
import { loadQuestionPage, saveQuestions } from "./lib/studyRepository.js";
import { TEMPLATE_QUESTIONS } from "./lib/templateCatalog.js";

const CATEGORIES = ["すべて", "生物", "地理", "情報", "歴史", "物理"];

export default function TemplateLibrary({ userId, onBack }) {
  const [category, setCategory] = useState("すべて");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState([]);
  const [addedIds, setAddedIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadAdded() {
      try {
        const rows = [];
        for (let offset = 0; ; offset += 100) {
          const page = await loadQuestionPage({ userId, limit: 100, offset });
          rows.push(...page);
          if (page.length < 100) break;
        }
        if (active) setAddedIds(new Set(rows.map(row => row.question_data?.templateId).filter(Boolean)));
      } catch (loadError) {
        if (active) setError(loadError?.message || "追加済みの問題を確認できませんでした。");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAdded();
    return () => { active = false; };
  }, [userId]);

  const visible = useMemo(() => TEMPLATE_QUESTIONS.filter(item => {
    const matchesCategory = category === "すべて" || item.category === category;
    const haystack = [item.question, item.answer, item.explanation, item.chapter, item.category].join(" ").toLowerCase();
    return matchesCategory && haystack.includes(query.trim().toLowerCase());
  }), [category, query]);

  function toggle(id) {
    if (addedIds.has(id)) return;
    setSelected(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  }

  function selectVisible() {
    const available = visible.filter(item => !addedIds.has(item.id)).map(item => item.id);
    setSelected(current => [...new Set([...current, ...available])]);
  }

  async function addSelected() {
    if (!selected.length || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    const byId = new Map(TEMPLATE_QUESTIONS.map(item => [item.id, item]));
    const payload = selected.map(id => {
      const item = byId.get(id);
      return {
        id: crypto.randomUUID(),
        templateId: item.id,
        category: item.category,
        chapter: item.chapter,
        question: item.question,
        type: item.type,
        difficulty: item.difficulty,
        answer: item.answer,
        correctAnswer: item.correctAnswer,
        explanation: item.explanation
      };
    }).filter(Boolean);
    try {
      await saveQuestions({ userId, questionDataList: payload });
      setAddedIds(current => new Set([...current, ...selected]));
      setNotice(selected.length + "問を問題集に追加しました。");
      setSelected([]);
    } catch (saveError) {
      setError(saveError?.message || "テンプレ問題を追加できませんでした。");
    } finally {
      setSaving(false);
    }
  }

  return <div className="screen-content template-library-screen">
    <div className="template-heading">
      <button type="button" className="template-back" onClick={onBack}>ホームへ戻る</button>
      <p className="eyebrow">CURATED STARTER QUESTIONS</p>
      <h1>テンプレ問題</h1>
      <p className="muted">内容を確認して、必要な問題だけ自分の問題集に追加できます。</p>
    </div>
    <div className="template-summary">
      <strong>{TEMPLATE_QUESTIONS.length}問</strong>
      <span>初期収録のオリジナル問題</span>
      <small>{addedIds.size}問追加済み</small>
    </div>
    <label className="template-search">問題を検索<input value={query} onChange={event => setQuery(event.target.value)} placeholder="問題文・答え・単元で検索" /></label>
    <div className="template-category-list" aria-label="教科で絞り込み">
      {CATEGORIES.map(item => <button type="button" key={item} className={category === item ? "selected" : ""} onClick={() => setCategory(item)}>{item}</button>)}
    </div>
    <div className="template-list-toolbar">
      <span>{visible.length}問を表示</span>
      <button type="button" onClick={selectVisible}>表示中をすべて選択</button>
    </div>
    {loading ? <p className="template-state">追加済みの問題を確認しています...</p> : visible.length ? <div className="template-question-list">
      {visible.map(item => {
        const added = addedIds.has(item.id);
        return <article className={"template-question-card" + (added ? " is-added" : "")} key={item.id}>
          <label className="template-select">
            <input type="checkbox" checked={added || selected.includes(item.id)} disabled={added} onChange={() => toggle(item.id)} />
            <span>{added ? "追加済み" : "選択"}</span>
          </label>
          <div className="template-question-meta"><span>{item.category}</span><span>{item.chapter}</span><span>{item.difficulty === "easy" ? "基礎" : item.difficulty === "hard" ? "発展" : "標準"}</span></div>
          <h2>{item.question}</h2>
          <details><summary>答えと解説を見る</summary><strong>{item.answer}</strong><p>{item.explanation}</p></details>
        </article>;
      })}
    </div> : <p className="template-state">条件に合う問題がありません。</p>}
    {error && <p className="template-error" role="alert">{error}</p>}
    {notice && <p className="template-notice" role="status">{notice}</p>}
    <div className="template-add-bar">
      <span>{selected.length}問を選択中</span>
      <button type="button" onClick={addSelected} disabled={!selected.length || saving || loading}>{saving ? "追加中..." : "選択した問題を追加"}</button>
    </div>
  </div>;
}
