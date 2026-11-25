import React, { useMemo, useState } from "react";

export default function QuestionListPage({ questions = [], onEdit, onDelete, onDeleteMany, onBack }) {
  const [category, setCategory] = useState("すべて");
  const [chapter, setChapter] = useState("すべて");
  const [expandedId, setExpandedId] = useState(null);
  const [selected, setSelected] = useState([]);
  const categories = useMemo(() => ["すべて", ...new Set(questions.map((q) => q.category || "未分類"))], [questions]);
  const chapters = useMemo(() => ["すべて", ...new Set(questions.filter((q) => category === "すべて" || q.category === category).map((q) => q.chapter).filter(Boolean))], [questions, category]);
  const filtered = questions.filter((q) => (category === "すべて" || (q.category || "未分類") === category) && (chapter === "すべて" || q.chapter === chapter));
  const idOf = (q) => String(q.cloudId ?? q.id);
  const toggle = (id) => setSelected((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);

  return (
    <section className="v3-question-list">
      <header><button type="button" onClick={onBack}>戻る</button><h1>問題一覧</h1><p>{filtered.length}問</p></header>
      <div className="v3-filter-row"><select value={category} onChange={(e) => { setCategory(e.target.value); setChapter("すべて"); }}>{categories.map((item) => <option key={item}>{item}</option>)}</select><select value={chapter} onChange={(e) => setChapter(e.target.value)}>{chapters.map((item) => <option key={item}>{item}</option>)}</select></div><div className="v3-list-actions"><button type="button" onClick={() => setSelected(filtered.map(idOf))}>表示中をすべて選択</button><button type="button" onClick={() => setSelected([])}>選択解除</button><button type="button" disabled={!selected.length || !onDeleteMany} onClick={() => onDeleteMany(selected)}>{selected.length}問を一括削除</button></div>
      <div className="v3-question-items">
        {filtered.map((question) => {
          const id = idOf(question);
          const open = expandedId === id;
          return <article key={id} className="v3-question-item">
            <label><input type="checkbox" checked={selected.includes(id)} onChange={() => toggle(id)} /><span>{question.question}</span></label>
            <div className="v3-question-meta"><span>{question.category}</span>{question.chapter ? <span>{question.chapter}</span> : null}<span>{question.difficulty}</span><span>{question.type}</span></div>
            <button type="button" onClick={() => setExpandedId(open ? null : id)}>{open ? "閉じる" : "詳細"}</button>
            {open ? <div className="v3-question-detail"><strong>答え</strong><p>{question.answer || (question.correctAnswers || []).map((i) => question.options?.[i]).join(" / ")}</p>{question.explanation ? <><strong>解説</strong><p>{question.explanation}</p></> : null}<div><button type="button" onClick={() => onEdit?.(question)}>編集</button><button type="button" onClick={() => onDelete?.(question)}>削除</button></div></div> : null}
          </article>;
        })}
        {filtered.length === 0 ? <p>条件に一致する問題がありません。</p> : null}
      </div>
      <p className="v3-selection-count">選択中：{selected.length}問</p>
    </section>
  );
}
