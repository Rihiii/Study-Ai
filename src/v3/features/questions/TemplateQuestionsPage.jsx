import React, { useMemo, useState } from "react";
import { getTemplateCategories, isTemplateAdded, prepareTemplateQuestion } from "../../domain/questions/templateQuestionService.js";

export default function TemplateQuestionsPage({ templates = [], questions = [], onAdd, onBack }) {
  const [category, setCategory] = useState("すべて");
  const [selected, setSelected] = useState([]);
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const categories = useMemo(() => getTemplateCategories(templates), [templates]);
  const visible = templates.filter((item) => category === "すべて" || item.category === category);
  const added = (item) => isTemplateAdded(item, questions);
  const available = visible.filter((item) => !added(item));
  const selectedCount = selected.filter((id) => !questions.some((q) => String(q.templateId) === String(id))).length;

  function toggle(id) {
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  async function addItems(items) {
    if (saving || !items.length) return;
    setSaving(true);
    setMessage("");
    let done = 0;
    let failed = null;
    for (const item of items) {
      try {
        await onAdd(prepareTemplateQuestion(item));
        done += 1;
        setSelected((current) => current.filter((id) => String(id) !== String(item.id)));
      } catch (error) {
        failed = { item, error };
        break;
      }
    }
    setMessage(failed
      ? `${done}問追加しました。「${failed.item.question}」で停止しました。${failed.error?.message ? `（${failed.error.message}）` : ""} 残りは選択状態です。`
      : `${done}問を問題集に追加しました。`);
    setSaving(false);
  }

  return (
    <section className="v3-template-page">
      <header><button type="button" onClick={onBack}>戻る</button><div><p className="v3-eyebrow">QUESTION LIBRARY</p><h1>テンプレ問題</h1></div></header>
      <p className="v3-template-intro">収録された問題を確認し、必要な問題だけ自分の問題集へ追加できます。</p>
      <div className="v3-template-categories">{categories.map((item) => <button type="button" key={item} className={category === item ? "is-active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div>
      {detail ? <article className="v3-template-detail"><button type="button" onClick={() => setDetail(null)}>一覧へ戻る</button><p>{detail.category} / {detail.chapter || detail.unit || "章未設定"}</p><h2>{detail.question}</h2>{detail.options?.length ? <ol>{detail.options.map((option, i) => <li key={i}>{option}</li>)}</ol> : null}<h3>答え</h3><p>{detail.answer || (detail.correctAnswers || []).map((i) => detail.options?.[i]).join(" / ")}</p>{detail.explanation ? <><h3>解説</h3><p>{detail.explanation}</p></> : null}<button type="button" disabled={saving || added(detail)} onClick={() => addItems([detail])}>{added(detail) ? "追加済み" : saving ? "追加中…" : "この問題を追加"}</button></article> : <>
        <div className="v3-template-toolbar"><strong>{visible.length}問</strong><button type="button" disabled={!available.length || saving} onClick={() => setSelected((current) => available.every((item) => current.includes(item.id)) ? current.filter((id) => !available.some((item) => item.id === id)) : [...new Set([...current, ...available.map((item) => item.id)])])}>表示中を全選択</button><button type="button" disabled={!selected.length || saving} onClick={() => setSelected([])}>選択解除</button><button type="button" disabled={!selectedCount || saving} onClick={() => addItems(templates.filter((item) => selected.includes(item.id) && !added(item)))}>{saving ? "追加中…" : `選択した${selectedCount}問を追加`}</button></div>
        <p>選択中：{selectedCount}問</p>
        {message ? <p role="status">{message}</p> : null}
        <div className="v3-template-list">{visible.map((item) => <article key={item.id} className="v3-template-item"><label><input type="checkbox" checked={selected.includes(item.id)} disabled={added(item) || saving} onChange={() => toggle(item.id)} /><span><strong>{item.question}</strong><small>{item.category} · {item.chapter || item.unit || "章未設定"} · {item.difficulty || "normal"}</small></span></label><button type="button" onClick={() => setDetail(item)}>詳細</button>{added(item) ? <span>追加済み</span> : null}</article>)}</div>
      </>}
    </section>
  );
}
