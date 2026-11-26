import { useEffect, useRef, useState } from "react";
import AuthScreen from "./auth/AuthScreen.jsx";
import TemplateLibrary from "./TemplateLibrary.jsx";
import AIQuestionGenerator from "./AIQuestionGenerator.jsx";
import { isSupabaseConfigured, supabase } from "./lib/supabase.js";
import { loadQuestionPage, saveQuestion, saveQuestions, updateQuestion, removeQuestion, loadStudyPool, recordStudyAnswer, saveDailyGoal, loadDailySummary, loadRecentStudyRecords } from "./lib/studyRepository.js";
import { loadChatSessions, saveChatMessage, loadStudyMemory, saveStudyMemory } from "./lib/chatRepository.js";
import { loadHostDashboard, saveHostLimits, saveImprovementProposals, updateImprovementProposalStatus, updateImprovementObservationStatus } from "./lib/hostRepository.js";
import { buildImprovementPrompt, normalizeImprovementDrafts } from "./lib/improvementEngine.js";
import { sendTutorMessage, gradeWrittenAnswer } from "./lib/aiRepository.js";
import { clearStudySession, loadStudySession, saveStudySession } from "./lib/studySessionStorage.js";

const NAV_ITEMS = [
  { id: "home", label: "ホーム", icon: "home" },
  { id: "questions", label: "問題", icon: "layers" },
  { id: "study", label: "学習", icon: "book" },
  { id: "weak", label: "弱点", icon: "target" },
  { id: "chat", label: "AIチャット", icon: "spark" }
];

function Icon({ name, size = 21 }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  const paths = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9.5V21h14V9.5M9 21v-7h6v7" /></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z" /><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h7" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
    user: <><circle cx="12" cy="8" r="3.5" /><path d="M4 21c.8-4 3.5-6 8-6s7.2 2 8 6" /></>,
    spark: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></>,
    send: <><path d="m21 3-7.2 18-3.7-7.1L3 10.2 21 3Z" /><path d="M10.1 13.9 15 9" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>
  };
  return <svg {...common}>{paths[name] || paths.spark}</svg>;
}

function BrandMark() {
  return <div className="brand-mark" aria-hidden="true">
    <svg viewBox="0 0 48 48" role="presentation">
      <path d="M24 4v5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="24" cy="3.5" r="2.2" fill="#8fe0ad" />
      <rect x="7" y="11" width="34" height="29" rx="10" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M13 18h22" stroke="currentColor" strokeWidth="1.5" opacity=".35" />
      <rect x="13" y="20" width="8" height="8" rx="3.5" fill="#8fe0ad" />
      <rect x="27" y="20" width="8" height="8" rx="3.5" fill="#8fe0ad" />
      <path d="M17 33c2 2.2 4.3 3.2 7 3.2s5-1 7-3.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M3 24h4M41 24h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".7" />
    </svg>
  </div>;
}

function SectionHeading({ eyebrow, title, action }) {
  return <div className="section-heading">
    <div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div>
    {action}
  </div>;
}

function HomeScreen({ onNavigate, userId }) {
  const [summary, setSummary] = useState({ totalQuestions: 0, todayAnswered: 0, todayCorrect: 0, dailyGoal: 20 });
  const [summaryError, setSummaryError] = useState("");
  const [recentRecords, setRecentRecords] = useState([]);
  useEffect(() => {
    let active = true;
    loadDailySummary(userId).then(data => { if (active) { setSummary(data); setSummaryError(""); } })
      .catch(error => { if (active) setSummaryError(error?.message || "学習データを読み込めませんでした"); });
    loadRecentStudyRecords(userId, 6).then(rows => { if (active) setRecentRecords(rows); }).catch(() => {});
    return () => { active = false; };
  }, [userId]);
  const progress = summary.dailyGoal > 0 ? Math.min(100, Math.round(summary.todayAnswered / summary.dailyGoal * 100)) : 0;
  const accuracy = summary.todayAnswered ? Math.round(summary.todayCorrect / summary.todayAnswered * 100) : 0;

  return <div className="home-page">
    <header className="home-header">
      <div className="home-logo">
        <div className="home-logo-icon"><BrandMark /></div>
        <div><h1>Study AI</h1><p>LEVEL UP!!</p></div>
      </div>
      <button className="profile-button" onClick={() => onNavigate("mypage")} aria-label="マイページ"><Icon name="user" size={19} /></button>
    </header>
    <div className="screen-content home-screen">
      <section className="welcome-card">
        <div className="welcome-text">
          <span className="welcome-label">WELCOME STUDENT!!</span>
          <h2>今日も一歩ずつ、<br />学習を進めよう。</h2>
          <p>自分のペースで大丈夫。今日の一歩を積み重ねよう。</p>
        </div>
        <div className="welcome-graphic"><BrandMark /></div>
      </section>
      <section className="goal-card">
        <div className="section-heading">
          <div><span className="eyebrow">YOUR PROGRESS</span><h2>今日の学習目標</h2></div>
          <span className="goal-tag">目標 {summary.dailyGoal}問</span>
        </div>
        <div className="progress-info">
          <strong>{summary.todayAnswered}<span> / {summary.dailyGoal} 問</span></strong>
          <span className="progress-percent">{progress}%</span>
        </div>
        <div className="progress-track"><div className="progress-fill" style={{ width: progress + "%" }} /></div>
        <p className="goal-message">{summaryError ? "学習データを取得できません" : progress >= 100 ? "今日の目標達成！すばらしい！" : summary.todayAnswered === 0 ? "今日の学習を始めてみよう！" : "いい調子！このまま続けよう。"}</p>
      </section>
      <section className="stats">
        <div className="stat-card"><span className="stat-icon"><Icon name="layers" size={19} /></span><div><p>登録した問題</p><strong>{summary.totalQuestions.toLocaleString()}<span>問</span></strong></div></div>
        <div className="stat-card"><span className="stat-icon"><Icon name="target" size={19} /></span><div><p>今日の正答率</p><strong>{accuracy}<span>%</span></strong></div></div>
      </section>
      <section className="recent-study-section">
        <div className="section-heading"><div><span className="eyebrow">RECENT ACTIVITY</span><h2>最近の学習</h2></div><span className="menu-note">直近6件</span></div>
        {recentRecords.length ? <div className="recent-study-list">{recentRecords.map(record => {
          const snapshot = record.question_snapshot || {};
          return <article className="recent-study-item" key={record.id}>
            <span className={record.is_correct ? "recent-result-mark correct" : "recent-result-mark incorrect"}>{record.is_correct ? "✓" : "×"}</span>
            <div><strong>{snapshot.question || "学習問題"}</strong><small>{snapshot.category || snapshot.subject || "未分類"} ・ {new Date(record.created_at).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"})}</small></div>
            <span className={record.is_correct ? "recent-result-label correct" : "recent-result-label incorrect"}>{record.is_correct ? "正解" : "復習"}</span>
          </article>;
        })}</div> : <div className="recent-study-empty">まだ学習履歴はありません。学習モードから始めてみましょう。</div>}
      </section>
      <section className="menu-section">
        <div className="section-heading menu-heading"><div><span className="eyebrow">LEARNING MENU</span><h2>学習メニュー</h2></div><span className="menu-note">何から始める？</span></div>
        <div className="menu-grid">
          <button className="menu-tile menu-register" onClick={() => onNavigate("questions")}><span className="tile-icon"><Icon name="plus" size={20} /></span><strong>問題を登録</strong><small>新しい問題を追加する</small><Icon name="arrow" size={17} /></button>
          <button className="menu-tile menu-study" onClick={() => onNavigate("study")}><span className="tile-icon"><Icon name="book" size={20} /></span><strong>学習モード</strong><small>問題を解いて理解を深める</small><Icon name="arrow" size={17} /></button>
          <button className="menu-tile" onClick={() => onNavigate("templates")}><span className="tile-icon"><Icon name="layers" size={20} /></span><strong>テンプレ問題</strong><small>分野別の問題を選んで追加</small><Icon name="arrow" size={17} /></button>
          <button className="menu-tile" onClick={() => onNavigate("aiGenerate")}><span className="tile-icon"><Icon name="spark" size={20} /></span><strong>AI問題生成</strong><small>教科や資料から問題を作成</small><Icon name="arrow" size={17} /></button>
          <button className="menu-tile" onClick={() => onNavigate("weak")}><span className="tile-icon"><Icon name="target" size={20} /></span><strong>弱点問題</strong><small>苦手な問題を重点的に</small><Icon name="arrow" size={17} /></button>
          <button className="menu-tile" onClick={() => onNavigate("chat")}><span className="tile-icon"><Icon name="spark" size={20} /></span><strong>AI チャット</strong><small>わからないことを質問する</small><Icon name="arrow" size={17} /></button>
        </div>
      </section>
      <div className="home-footer-note">{summaryError ? summaryError : "毎日の小さな積み重ねが、大きな力になります。"}</div>
    </div>
  </div>;
}

function ChatScreen({ userId }) {
  const greeting = { role: "assistant", text: "こんにちは！StudyAIです。\n勉強でわからないことや、問題の解説など、気軽に質問してください。" };
  const [messages, setMessages] = useState([greeting]);
  const [value, setValue] = useState("");
  const [thinking, setThinking] = useState(false);
  const [history, setHistory] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [chatError, setChatError] = useState("");
  const [showShortcuts, setShowShortcuts] = useState(false);
  const shortcuts = ["学習状況を教えて", "苦手分野を分析して", "復習問題を出して", "今解いている問題を解説して", "数学の問題を出して", "勉強方法を教えて", "StudyAIの使い方を教えて", "わからない言葉を報告"];
  const mention = value.match(/@([^\s@]*)$/);
  const matchingShortcuts = mention ? shortcuts.filter(item => item.includes(mention[1])) : [];
  const sessionIdRef = useRef(crypto.randomUUID());
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    let active = true;
    loadChatSessions(userId).then(sessions => {
      if (!active) return;
      setHistory(sessions);
      if (sessions.length) {
        const latest = sessions[0];
        sessionIdRef.current = latest.id.startsWith("legacy-") ? crypto.randomUUID() : latest.id;
        setMessages(latest.messages.length ? latest.messages : [greeting]);
      }
    }).catch(error => {
      if (active) setChatError(error?.message || "チャット履歴を読み込めませんでした");
    }).finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  function startNewChat() {
    sessionIdRef.current = crypto.randomUUID();
    setMessages([greeting]);
    setHistoryOpen(false);
    setChatError("");
  }

  function openHistorySession(session) {
    sessionIdRef.current = session.id.startsWith("legacy-") ? crypto.randomUUID() : session.id;
    setMessages(session.messages.length ? session.messages : [greeting]);
    setHistoryOpen(false);
    setChatError("");
  }

  async function sendMessage(event) {
    event.preventDefault();
    const text = value.trim();
    if (!text || thinking) return;
    const conversation = messages.slice(-6).map(item => ({ role: item.role, text: item.text }));
    const userMessage = { role: "user", text };
    setMessages(current => [...current, userMessage]);
    setValue("");
    setThinking(true);
    setChatError("");
    try {
      await saveChatMessage({ userId, role: "user", content: text, sessionId: sessionIdRef.current });
      const savedStudy = loadStudySession(userId);
      const activeQuestion = savedStudy?.pool?.[savedStudy.index];
      const studyContext = activeQuestion ? {
        question: String(activeQuestion.data?.question || "").slice(0, 3000),
        referenceAnswer: String(activeQuestion.data?.correctAnswer || activeQuestion.data?.answer || "").slice(0, 2000),
        explanation: String(activeQuestion.data?.explanation || "").slice(0, 2000),
        studentAnswer: String(savedStudy.answer || "").slice(0, 2000),
        questionType: String(activeQuestion.data?.type || "written"),
        questionNumber: Number(savedStudy.index) + 1,
        totalQuestions: Number(savedStudy.pool?.length) || 0
      } : null;
      const data = await sendTutorMessage({ message: text, conversation, studyContext });
      const assistantMessage = { role: "assistant", text: data.answer, provider: data.provider };
      setMessages(current => [...current, assistantMessage]);
      await saveChatMessage({ userId, role: "assistant", content: assistantMessage.text, sessionId: sessionIdRef.current });
      const updated = await loadChatSessions(userId);
      setHistory(updated);
    } catch (error) {
      const message = error?.message || "AIへの接続に失敗しました。時間をおいて再度お試しください。";
      setChatError(message);
      setMessages(current => [...current, { role: "assistant", text: "申し訳ありません。回答を取得できませんでした。\n" + message }]);
    } finally {
      setThinking(false);
    }
  }

  return <section className="chat-screen" aria-label="AIチャット">
    <header className="chat-header">
      <div className="chat-heading"><div className="chat-avatar"><Icon name="spark" size={20} /></div><div><strong>StudyAI</strong><span><i /> {thinking ? "思考中..." : "学習アシスタント"}</span></div></div>
      <div className="chat-header-actions">
        <button className="icon-button" onClick={startNewChat} aria-label="新しいチャット"><Icon name="plus" size={18} /></button>
        <button className="icon-button" onClick={() => setHistoryOpen(open => !open)} aria-label="チャット履歴"><Icon name="menu" /></button>
      </div>
    </header>
    {historyOpen && <aside className="chat-history-panel">
      <div className="chat-history-title"><strong>最近のチャット</strong><button className="history-new-button" onClick={startNewChat}><Icon name="plus" size={15} />新しいチャット</button></div>
      {historyLoading ? <p className="history-empty">履歴を読み込んでいます...</p> : history.length === 0 ? <p className="history-empty">まだチャット履歴はありません。</p> :
        history.map(session => {
          const firstUser = session.messages.find(item => item.role === "user");
          return <button className="history-item" key={session.id} onClick={() => openHistorySession(session)}>
            <strong>{(firstUser?.text || "StudyAIとの会話").slice(0, 42)}</strong>
            <small>{new Date(session.updatedAt).toLocaleString("ja-JP", { month:"numeric", day:"numeric", hour:"2-digit", minute:"2-digit" })}</small>
          </button>;
        })}
    </aside>}
    <div className="chat-messages" ref={listRef}>
      <div className="chat-date">STUDYAI ASSISTANT</div>
      {messages.map((message, index) => <div className={`message-row ${message.role}`} key={message.id || index}>
        {message.role === "assistant" && <div className="message-avatar"><Icon name="spark" size={15} /></div>}
        <div><div className="message-bubble">{message.text}</div>{message.provider && <small className="message-provider">{message.provider === "cloudflare" ? "Cloudflare AI" : message.provider === "groq" ? "Groq" : message.provider === "studyai" ? "StudyAI" : "Gemini"}</small>}</div>
      </div>)}
      {thinking && <div className="message-row assistant"><div className="message-avatar"><Icon name="spark" size={15} /></div><div className="message-bubble thinking"><span>考えています</span><i /><i /><i /></div></div>}
    </div>
    <div className="chat-compose-wrap">
      {chatError && <p className="chat-error" role="status">{chatError}</p>}
      {showShortcuts && mention && <div className="chat-shortcut-panel">{(matchingShortcuts.length ? matchingShortcuts : shortcuts).map(item => <button type="button" key={item} onClick={() => { setValue(current => current.replace(/@[^\s@]*$/, "@" + item + " ")); setShowShortcuts(false); inputRef.current?.focus(); }}>@{item}</button>)}</div>}
      <form className="chat-compose" onSubmit={sendMessage}>
        <input ref={inputRef} value={value} onChange={event => { setValue(event.target.value); setShowShortcuts(/@[^\s@]*$/.test(event.target.value)); }} placeholder="メッセージを入力..." aria-label="メッセージ" />
        <button className="send-button" type="submit" disabled={!value.trim() || thinking} aria-label="送信"><Icon name="send" size={18} /></button>
      </form>
      <div className="compose-hint">StudyAI は回答を間違えることがあります。大切な内容は確認してください。</div>
    </div>
  </section>;
}

function QuestionsScreen({ userId }) {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [chapterFilter, setChapterFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState({ category: "生物", chapter: "", difficulty: "normal", type: "written", question: "", answer: "", explanation: "", optionsText: "", correctAnswersText: "", keywordsText: "", image: "" });

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const rows = await loadQuestionPage({ userId, limit: 100, offset: 0 });
      setItems(rows);
      setHasMore(rows.length === 100);
      setOffset(rows.length);
    } catch (err) {
      setError(err?.message || "問題を読み込めませんでした");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { refresh(); }, [userId]);

  async function loadMoreQuestions() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const rows = await loadQuestionPage({ userId, limit: 100, offset });
      setItems(current => [...current, ...rows]);
      setOffset(current => current + rows.length);
      setHasMore(rows.length === 100);
    } catch (err) {
      setError(err?.message || "続きの問題を読み込めませんでした");
    } finally {
      setLoadingMore(false);
    }
  }

  async function importBulkQuestions(event) {
    event.preventDefault();
    if (bulkSaving) return;
    setError("");
    let parsed;
    try { parsed = JSON.parse(bulkText); }
    catch { setError("JSONの形式を確認してください。"); return; }
    if (!Array.isArray(parsed) || parsed.length === 0) { setError("JSON配列で1問以上を指定してください。"); return; }
    if (parsed.length > 300) { setError("一度に登録できる問題は300問までです。"); return; }
    const normalizedQuestions = [];
    for (let index = 0; index < parsed.length; index += 1) {
      const item = parsed[index];
      if (!item || typeof item !== "object" || Array.isArray(item)) { setError((index + 1) + "問目の形式が正しくありません。"); return; }
      const question = String(item.question ?? item.prompt ?? "").trim();
      const answer = String(item.correctAnswer ?? item.answer ?? "").trim();
      const options = Array.isArray(item.options) ? item.options : [];
      const rawCorrectAnswers = item.correctAnswers;
      const correctAnswers = Array.isArray(rawCorrectAnswers) ? rawCorrectAnswers : rawCorrectAnswers != null ? [rawCorrectAnswers] : answer ? [answer] : [];
      const type = item.type === "explanation" ? "explain" : ["written", "single", "multiple", "ordering", "explain"].includes(item.type) ? item.type : "written";
      const hasExplanationCriteria = type === "explain" && (
        (Array.isArray(item.requiredKeywords) && item.requiredKeywords.length > 0) ||
        (Array.isArray(item.required_keywords) && item.required_keywords.length > 0) ||
        Boolean(String(item.explanation || "").trim())
      );
      if (!question || (!answer && options.length === 0 && !hasExplanationCriteria)) { setError((index + 1) + "問目に問題文または正解データがありません。"); return; }
      if (["single", "multiple", "ordering"].includes(type) && (options.length < 2 || correctAnswers.length === 0)) { setError((index + 1) + "問目の選択肢または正解が不足しています。"); return; }
      normalizedQuestions.push({
        id: crypto.randomUUID(),
        category: String(item.category ?? item.subject ?? "未分類"),
        chapter: String(item.chapter ?? ""),
        difficulty: ["easy", "normal", "hard"].includes(item.difficulty) ? item.difficulty : "normal",
        type,
        question,
        answer: answer || correctAnswers.join("、"),
        correctAnswer: answer || String(correctAnswers[0] ?? ""),
        ...(options.length ? { options, correctAnswers } : {}),
        ...(Array.isArray(item.requiredKeywords) ? { requiredKeywords: item.requiredKeywords.map(String) } : Array.isArray(item.required_keywords) ? { requiredKeywords: item.required_keywords.map(String) } : {}),
        explanation: String(item.explanation ?? ""),
        ...(typeof item.image === "string" ? { image: item.image } : typeof item.imageUrl === "string" ? { image: item.imageUrl } : {})
      });
    }
    setBulkSaving(true);
    try {
      await saveQuestions({ userId, questionDataList: normalizedQuestions });
      setBulkText("");
      setBulkOpen(false);
      await refresh();
      setError(normalizedQuestions.length + "問を一括登録しました。");
    } catch (err) {
      setError(err?.message || "一括登録に失敗しました。");
    } finally {
      setBulkSaving(false);
    }
  }

  const normalized = items.map(row => ({ ...row, data: row.question_data || {} }));
  const categories = [...new Set(normalized.map(row => row.data.category || row.data.subject).filter(Boolean))].sort();
  const chapters = [...new Set(normalized.map(row => row.data.chapter).filter(Boolean))].sort();
  const visible = normalized.filter(row => {
    const data = row.data;
    const text = [data.question, data.answer, data.correctAnswer, data.explanation, data.chapter, data.category, data.subject].filter(Boolean).join(" ").toLowerCase();
    const matchesText = text.includes(query.toLowerCase());
    const matchesCategory = category === "all" || (data.category || data.subject) === category;
    const matchesChapter = chapterFilter === "all" || data.chapter === chapterFilter;
    const matchesDifficulty = difficultyFilter === "all" || data.difficulty === difficultyFilter;
    return matchesText && matchesCategory && matchesChapter && matchesDifficulty;
  });

  async function createQuestion(event) {
    event.preventDefault();
    if (!draft.question.trim() || saving) return;
    const choiceType = ["single", "multiple", "ordering"].includes(draft.type);
    const options = draft.optionsText.split("\n").map(value => value.trim()).filter(Boolean);
    const correctAnswers = draft.correctAnswersText.split("\n").map(value => value.trim()).filter(Boolean);
    if (choiceType && (options.length < 2 || !correctAnswers.length)) { setError("選択肢を2つ以上、正解を1つ以上入力してください。"); return; }
    if (!choiceType && !draft.answer.trim() && !(draft.type === "explain" && (draft.keywordsText.trim() || draft.explanation.trim()))) { setError("正解、または説明問題用の採点キーワード・解説を入力してください。"); return; }
    setSaving(true);
    setError("");
    try {
      const questionData = {
        id: editingId ? (items.find(row => row.id === editingId)?.question_data?.id || crypto.randomUUID()) : crypto.randomUUID(),
        category: draft.category.trim(),
        chapter: draft.chapter.trim(),
        difficulty: draft.difficulty,
        type: draft.type,
        question: draft.question.trim(),
        answer: choiceType ? correctAnswers.join("、") : draft.answer.trim(),
        correctAnswer: choiceType ? correctAnswers[0] : draft.answer.trim(),
        ...(choiceType ? { options, correctAnswers } : {}),
        ...(draft.type === "explain" ? { requiredKeywords: draft.keywordsText.split("\n").map(value => value.trim()).filter(Boolean) } : {}),
        explanation: draft.explanation.trim(),
        ...(draft.image.trim() ? { image: draft.image.trim() } : {})
      };
      if (editingId) await updateQuestion({ userId, questionId: editingId, questionData });
      else await saveQuestion({ userId, questionData });
      setDraft(current => ({ ...current, question: "", answer: "", explanation: "", optionsText: "", correctAnswersText: "", keywordsText: "", image: "" }));
      setEditingId(null);
      setShowForm(false);
      await refresh();
    } catch (err) {
      setError(err?.message || "問題を保存できませんでした");
    } finally {
      setSaving(false);
    }
  }

  function beginEdit(row) {
    const data = row.question_data || {};
    setEditingId(row.id);
    setDraft({
      category: data.category || data.subject || "",
      chapter: data.chapter || "",
      difficulty: ["easy","normal","hard"].includes(data.difficulty) ? data.difficulty : "normal",
      type: data.type === "explanation" ? "explain" : ["written","single","multiple","ordering","explain"].includes(data.type) ? data.type : "written",
      question: data.question || "",
      answer: data.correctAnswer || data.answer || "",
      explanation: data.explanation || "",
      optionsText: Array.isArray(data.options) ? data.options.map(option => typeof option === "string" ? option : option.text || option.label || option.value || "").join("\n") : "",
      correctAnswersText: Array.isArray(data.correctAnswers) ? data.correctAnswers.map(String).join("\n") : (data.correctAnswer || data.answer ? String(data.correctAnswer || data.answer) : ""),
      keywordsText: Array.isArray(data.requiredKeywords) ? data.requiredKeywords.join("\n") : Array.isArray(data.required_keywords) ? data.required_keywords.join("\n") : "",
      image: data.image || data.imageUrl || ""
    });
    setShowForm(true);
    setBulkOpen(false);
    setError("");
  }

  function closeQuestionForm() {
    setShowForm(false);
    setEditingId(null);
    setDraft({ category: "生物", chapter: "", difficulty: "normal", type: "written", question: "", answer: "", explanation: "", optionsText: "", correctAnswersText: "", keywordsText: "", image: "" });
  }

  async function deleteQuestion(id) {
    if (!window.confirm("この問題を削除しますか？")) return;
    try {
      await removeQuestion({ userId, questionId: id });
      await refresh();
    } catch (err) {
      setError(err?.message || "削除できませんでした");
    }
  }

  return <div className="screen-content questions-screen">
    <div className="questions-title-row"><div><p className="eyebrow">YOUR QUESTION LIBRARY</p><h1>問題一覧</h1><p className="muted">登録した問題を整理して、いつでも復習できます。</p></div><div className="question-header-actions"><button className="bulk-question-button" onClick={() => { setBulkOpen(value => !value); setShowForm(false); setEditingId(null); }}>一括登録</button><button className="add-question-button" onClick={() => { if (showForm) closeQuestionForm(); else { setEditingId(null); setBulkOpen(false); setDraft({ category: "生物", chapter: "", difficulty: "normal", type: "written", question: "", answer: "", explanation: "", optionsText: "", correctAnswersText: "", keywordsText: "", image: "" }); setShowForm(true); } }}><Icon name="plus" size={18} />追加</button></div></div>
    <div className="question-library-summary"><strong>{items.length.toLocaleString()}</strong><span>件を表示中</span><small>読み込み済み</small></div>
    {bulkOpen && <form className="question-form bulk-question-form" onSubmit={importBulkQuestions}>
      <div className="form-heading"><strong>問題を一括登録</strong><button type="button" className="icon-button" onClick={() => setBulkOpen(false)} aria-label="閉じる"><Icon name="close" size={18} /></button></div>
      <p className="bulk-help">JSON配列を貼り付けてください。最大300問まで一度に登録できます。</p>
      <textarea value={bulkText} onChange={event => setBulkText(event.target.value)} rows={9} spellCheck="false" placeholder={'[{"category":"生物","chapter":"免疫","question":"抗体を産生する細胞は？","answer":"形質細胞","explanation":"B細胞が分化して形質細胞になる。"}]'}/>
      <button className="primary-button form-submit" disabled={bulkSaving || !bulkText.trim()}>{bulkSaving ? "一括登録中..." : "JSONを読み込んで登録する"} <Icon name="arrow" size={16} /></button>
    </form>}
    {showForm && <form className="question-form" onSubmit={createQuestion}>
      <div className="form-heading"><strong>{editingId ? "問題を編集" : "新しい問題を登録"}</strong><button type="button" className="icon-button" onClick={closeQuestionForm} aria-label="閉じる"><Icon name="close" size={18} /></button></div>
      <label>科目<input value={draft.category} onChange={e => setDraft({...draft,category:e.target.value})} required /></label>
      <label>章・単元<input value={draft.chapter} onChange={e => setDraft({...draft,chapter:e.target.value})} placeholder="例：免疫" /></label>
      <div className="form-two-columns">
        <label>難易度<select value={draft.difficulty} onChange={e => setDraft({...draft,difficulty:e.target.value})}><option value="easy">易しい</option><option value="normal">普通</option><option value="hard">難しい</option></select></label>
        <label>形式<select value={draft.type} onChange={e => setDraft({...draft,type:e.target.value})}><option value="written">記述</option><option value="single">単一選択</option><option value="multiple">複数選択</option><option value="ordering">並べ替え</option><option value="explain">説明</option></select></label>
      </div>
      <label>問題文<textarea value={draft.question} onChange={e => setDraft({...draft,question:e.target.value})} rows={3} required /></label>
      {["single","multiple","ordering"].includes(draft.type) ? <>
        <label>選択肢（1行に1つ）<textarea value={draft.optionsText} onChange={e => setDraft({...draft,optionsText:e.target.value})} rows={4} placeholder={"選択肢A\n選択肢B\n選択肢C"} required /></label>
        <label>正解（選択肢と同じ文字を1行に1つ）<textarea value={draft.correctAnswersText} onChange={e => setDraft({...draft,correctAnswersText:e.target.value})} rows={2} placeholder="正解の選択肢" required /></label>
      </> : <label>正解<input value={draft.answer} onChange={e => setDraft({...draft,answer:e.target.value})} required={draft.type !== "explain" || !(draft.keywordsText.trim() || draft.explanation.trim())} /></label>}
      {draft.type === "explain" && <label>採点キーワード（1行に1つ）<textarea value={draft.keywordsText} onChange={e => setDraft({...draft,keywordsText:e.target.value})} rows={2} placeholder={"重要語句1\n重要語句2"} /></label>}
      <label>画像URL（任意）<input type="url" value={draft.image} onChange={e => setDraft({...draft,image:e.target.value})} placeholder="https://..." /></label>
      <label>解説<textarea value={draft.explanation} onChange={e => setDraft({...draft,explanation:e.target.value})} rows={2} /></label>
      <button className="primary-button form-submit" disabled={saving}>{saving ? "保存中..." : editingId ? "変更を保存する" : "問題を保存する"} <Icon name="arrow" size={16} /></button>
    </form>}
    <div className="question-filters"><input value={query} onChange={e => setQuery(e.target.value)} placeholder="問題文・答え・章を検索" aria-label="問題を検索" /><select value={category} onChange={e => setCategory(e.target.value)}><option value="all">すべての科目</option>{categories.map(item => <option key={item} value={item}>{item}</option>)}</select><select value={chapterFilter} onChange={e => setChapterFilter(e.target.value)}><option value="all">すべての章</option>{chapters.map(item => <option key={item} value={item}>{item}</option>)}</select><select value={difficultyFilter} onChange={e => setDifficultyFilter(e.target.value)}><option value="all">すべての難易度</option><option value="easy">易しい</option><option value="normal">普通</option><option value="hard">難しい</option></select></div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    {loading ? <div className="empty-panel">問題を読み込んでいます...</div> : visible.length === 0 ? <div className="empty-panel"><strong>該当する問題がありません</strong><p>検索条件を変えるか、新しい問題を登録してください。</p></div> :
      <div className="question-list">{visible.map(row => <article className="question-item" key={row.id}>
        <div className="question-item-meta"><span>{row.data.category || row.data.subject || "未分類"}</span><span>{row.data.chapter || "章未設定"}</span><span>{row.data.difficulty || "難易度未設定"}</span></div>
        <strong>{row.data.question || "問題文がありません"}</strong>
        <p>正解：{row.data.correctAnswer || row.data.answer || (row.data.type === "explain" || row.data.type === "explanation" ? "AI採点（キーワード・解説）" : "未設定")}</p>
        <div className="question-item-actions"><button className="edit-question" onClick={() => beginEdit(row)}>編集</button><button className="delete-question" onClick={() => deleteQuestion(row.id)}>削除</button></div>
      </article>)}</div>}
    {!loading && hasMore && <button className="load-more-questions" onClick={loadMoreQuestions} disabled={loadingMore}>{loadingMore ? "読み込み中..." : "さらに100問読み込む"}</button>}
  </div>;
}


function WeakQuestionsScreen({ userId, onStartReview }) {
  const [rows, setRows] = useState([]);
  const [subject, setSubject] = useState("all");
  const [chapter, setChapter] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    loadStudyPool(userId, { weakOnly: true }).then(data => {
      if (active) setRows(data);
    }).catch(err => {
      if (active) setError(err?.message || "弱点問題を読み込めませんでした。");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]);

  const subjects = [...new Set(rows.map(row => row.data?.category || row.data?.subject).filter(Boolean))].sort();
  const chapters = [...new Set(rows.filter(row => subject === "all" || (row.data?.category || row.data?.subject) === subject).map(row => row.data?.chapter).filter(Boolean))].sort();
  const difficulties = [...new Set(rows.map(row => row.data?.difficulty).filter(Boolean))];
  const visible = rows.filter(row => (subject === "all" || (row.data?.category || row.data?.subject) === subject) && (chapter === "all" || row.data?.chapter === chapter) && (difficulty === "all" || row.data?.difficulty === difficulty));

  return <div className="screen-content weak-screen">
    <p className="eyebrow">REVIEW YOUR WEAK POINTS</p><h1>弱点問題</h1>
    <p className="muted">間違えた問題や復習指定した問題をまとめています。正解を重ねて習得すると、ここから自動で外れます。</p>
    <section className="weak-summary-card"><div><small>復習が必要な問題</small><strong>{loading ? "—" : visible.length.toLocaleString()}<span>問</span></strong></div><button className="primary-button" onClick={() => onStartReview({ subject, chapter, difficulty })} disabled={loading || visible.length === 0}>まとめて復習する <Icon name="arrow" size={16} /></button></section>
    <div className="weak-filters"><select value={subject} onChange={event => { setSubject(event.target.value); setChapter("all"); }}><option value="all">すべての科目</option>{subjects.map(item => <option key={item} value={item}>{item}</option>)}</select><select value={chapter} onChange={event => setChapter(event.target.value)}><option value="all">すべての章</option>{chapters.map(item => <option key={item} value={item}>{item}</option>)}</select><select value={difficulty} onChange={event => setDifficulty(event.target.value)}><option value="all">すべての難易度</option>{difficulties.map(item => <option key={item} value={item}>{item === "easy" ? "易しい" : item === "hard" ? "難しい" : "普通"}</option>)}</select></div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    {loading ? <div className="empty-panel">弱点問題を読み込んでいます...</div> : visible.length === 0 ? <div className="empty-panel"><strong>復習が必要な問題はありません</strong><p>学習を続けると、間違えた問題がここに自動で追加されます。</p></div> :
      <div className="weak-question-list">{visible.map(row => {
        const data = row.data || {};
        const progress = row.progress || {};
        return <article className="weak-question-card" key={row.id}>
          <div className="question-item-meta"><span>{data.category || data.subject || "未分類"}</span>{data.chapter && <span>{data.chapter}</span>}<span>{data.difficulty || "標準"}</span></div>
          <strong>{data.question || "問題文がありません"}</strong>
          <div className="weak-question-meta"><span>間違い {Number(progress.wrong_count) || 0}回</span><span>弱点スコア {Number(progress.weakness_score) || 0}</span>{progress.manual_review && <span className="manual-review-tag">復習指定</span>}</div>
        </article>;
      })}</div>}
  </div>;
}

function normalizeStudyAnswer(value) {
  return String(value ?? "").normalize("NFKC").toLowerCase().replace(/[。、，．,.!?！？]/g, "").replaceAll(" ", "").replaceAll("　", "");
}

function StudyScreen({ userId, initialWeakOnly = false, initialSubjectFilter = "all", initialChapterFilter = "all", initialDifficultyFilter = "all", onSessionStatusChange }) {
  const [phase, setPhase] = useState("setup");
  const [count, setCount] = useState(20);
  const [weakOnly, setWeakOnly] = useState(initialWeakOnly);
  const [pool, setPool] = useState([]);
  const [availablePool, setAvailablePool] = useState([]);
  const [poolLoading, setPoolLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState(initialSubjectFilter);
  const [chapterFilter, setChapterFilter] = useState(initialChapterFilter);
  const [difficultyFilter, setDifficultyFilter] = useState(initialDifficultyFilter);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [selectedOptions, setSelectedOptions] = useState([]);
  const [orderingOptions, setOrderingOptions] = useState([]);
  const [result, setResult] = useState(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saveWarning, setSaveWarning] = useState("");
  const [restoreChecked, setRestoreChecked] = useState(false);
  const [sessionRestored, setSessionRestored] = useState(false);
  const lastQuestionIdRef = useRef(null);

  useEffect(() => {
    const saved = loadStudySession(userId);
    if (saved) {
      setPhase(saved.phase);
      setCount(saved.count);
      setWeakOnly(saved.weakOnly);
      setPool(saved.pool);
      setIndex(saved.index);
      setSubjectFilter(saved.subjectFilter);
      setChapterFilter(saved.chapterFilter);
      setDifficultyFilter(saved.difficultyFilter);
      setAnswer(saved.answer);
      setSelectedOptions(saved.selectedOptions);
      setOrderingOptions(saved.orderingOptions);
      setResult(saved.result);
      setResults(saved.results);
      setSessionRestored(true);
    }
    setRestoreChecked(true);
  }, [userId]);

  useEffect(() => {
    if (!restoreChecked) return;
    if (phase !== "study") {
      clearStudySession(userId);
      onSessionStatusChange?.(false);
      return;
    }
    if (saving) return;
    const compactPool = pool.map(row => ({
      id: row.id,
      created_at: row.created_at,
      data: row.data || row.question_data || {},
      progress: row.progress || null
    }));
    const saved = saveStudySession(userId, {
      phase,
      pool: compactPool,
      index,
      count,
      weakOnly,
      subjectFilter,
      chapterFilter,
      difficultyFilter,
      answer,
      selectedOptions,
      orderingOptions,
      result,
      results
    });
    onSessionStatusChange?.(saved);
  }, [userId, restoreChecked, phase, pool, index, count, weakOnly, subjectFilter, chapterFilter, difficultyFilter, answer, selectedOptions, orderingOptions, result, results, saving, onSessionStatusChange]);

  useEffect(() => {
    let active = true;
    setPoolLoading(true);
    loadStudyPool(userId, { weakOnly: false }).then(rows => {
      if (active) setAvailablePool(rows);
    }).catch(err => {
      if (active) setError(err?.message || "問題を読み込めませんでした。");
    }).finally(() => { if (active) setPoolLoading(false); });
    return () => { active = false; };
  }, [userId]);

  const subjects = [...new Set(availablePool.map(row => row.data?.category || row.data?.subject).filter(Boolean))].sort();
  const chapters = [...new Set(availablePool.filter(row => subjectFilter === "all" || (row.data?.category || row.data?.subject) === subjectFilter).map(row => row.data?.chapter).filter(Boolean))].sort();
  const availableDifficulties = [...new Set(availablePool.map(row => row.data?.difficulty).filter(Boolean))];
  const filteredStudyPool = availablePool.filter(row => {
    const data = row.data || {};
    const progress = row.progress || {};
    const matchesWeak = !weakOnly || (!progress.mastered && (Boolean(progress.manual_review) || Number(progress.weakness_score) > 0 || Number(progress.wrong_count) > 0));
    return matchesWeak && (subjectFilter === "all" || (data.category || data.subject) === subjectFilter) &&
      (chapterFilter === "all" || data.chapter === chapterFilter) &&
      (difficultyFilter === "all" || data.difficulty === difficultyFilter);
  });

  async function startStudy() {
    setLoading(true);
    setError("");
    try {
      const allQuestions = filteredStudyPool;
      if (!allQuestions.length) {
        setError(weakOnly ? "復習対象の弱点問題はまだありません。通常の学習に切り替えてください。" : "学習できる問題がありません。先に問題を登録してください。");
        return;
      }
      setPool(allQuestions.slice(0, Math.min(Number(count), 300)));
      setIndex(0);
      setAnswer("");
      setSelectedOptions([]);
      setResult(null);
      setResults([]);
      setSaveWarning("");
      setSessionRestored(false);
      setPhase("study");
    } catch (err) {
      setError(err?.message || "問題を読み込めませんでした。");
    } finally {
      setLoading(false);
    }
  }

  const current = pool[index];
  const data = current?.data || {};
  const type = data.type === "explanation" ? "explain" : data.type || "written";
  const options = Array.isArray(data.options) ? data.options.map((option, optionIndex) => {
    if (typeof option === "string") return { value: option, label: option };
    const label = String(option?.text ?? option?.label ?? option?.value ?? option?.name ?? ("選択肢 " + (optionIndex + 1)));
    return { value: String(option?.value ?? option?.id ?? label), label };
  }) : [];
  useEffect(() => {
    if (!current) return;
    const restoringCurrentQuestion = sessionRestored && lastQuestionIdRef.current === null;
    if (restoringCurrentQuestion) {
      if (type === "ordering" && orderingOptions.length === 0) {
        setOrderingOptions([...options].sort(() => Math.random() - 0.5));
      }
    } else {
      setOrderingOptions([...options].sort(() => Math.random() - 0.5));
      setSelectedOptions([]);
    }
    lastQuestionIdRef.current = current.id;
  }, [current?.id]);

  function expectedOptionValues() {
    const raw = data.correctAnswers ?? data.correctAnswer ?? data.answer ?? [];
    const values = Array.isArray(raw) ? raw : [raw];
    return values.map(value => {
      if (typeof value === "number") return options[value]?.value ?? String(value);
      if (value && typeof value === "object") return String(value.value ?? value.id ?? value.text ?? value.label ?? "");
      const text = String(value ?? "");
      const numeric = Number(text);
      return text.trim() !== "" && Number.isInteger(numeric) && numeric >= 0 && numeric < options.length ? options[numeric].value : text;
    }).filter(Boolean);
  }

  function gradeCurrent(manual = false) {
    if (manual) return false;
    if (type === "single" || type === "multiple" || type === "ordering") {
      const expected = expectedOptionValues().map(normalizeStudyAnswer);
      const actual = selectedOptions.map(normalizeStudyAnswer);
      if (type !== "ordering") { expected.sort(); actual.sort(); }
      return expected.length > 0 && expected.length === actual.length && expected.every((item, i) => item === actual[i]);
    }
    const accepted = [data.correctAnswer, data.answer, ...(Array.isArray(data.correctAnswers) ? data.correctAnswers : [])]
      .filter(value => typeof value === "string" && value.trim())
      .map(normalizeStudyAnswer);
    const submitted = normalizeStudyAnswer(answer);
    if (!submitted) return false;
    if (accepted.includes(submitted)) return true;
    const keywords = Array.isArray(data.requiredKeywords) ? data.requiredKeywords : Array.isArray(data.required_keywords) ? data.required_keywords : [];
    if (keywords.length) {
      const matched = keywords.filter(keyword => submitted.includes(normalizeStudyAnswer(keyword)));
      return matched.length >= Math.max(1, Math.ceil(keywords.length * 0.6));
    }
    return false;
  }

  async function submitAnswer(manual = false) {
    if (!current || result || saving) return;
    let correct = gradeCurrent(manual);
    let aiGrade = null;
    setSaving(true);
    setSaveWarning("");
    if (!manual && !["single", "multiple", "ordering"].includes(type) && answer.trim()) {
      const gradeBody = {
        question: data.question || "",
        studentAnswer: answer,
        referenceAnswer: data.correctAnswer || data.answer || "",
        explanation: data.explanation || "",
        requiredKeywords: data.requiredKeywords || data.required_keywords || []
      };
      try {
        const gradeData = await gradeWrittenAnswer(gradeBody);
        correct = gradeData.correct;
        aiGrade = {
          score: gradeData.score,
          feedback: gradeData.feedback || "",
          missingPoints: gradeData.missingPoints || [],
          provider: gradeData.provider || "gemini",
          fallbackUsed: gradeData.fallbackUsed === true,
          reason: gradeData.reason || "",
          understoodPoints: gradeData.understoodPoints || "",
          explanation: gradeData.explanation || "",
          improvedAnswer: gradeData.improvedAnswer || "",
          confidence: gradeData.confidence || "medium"
        };
      } catch (err) {
        setSaveWarning("AI採点に接続できなかったため、登録キーワードによる暫定判定を使用しました。 " + (err?.message || ""));
      }
    }
    setResult({ correct, manual, aiGrade });
    try {
      await recordStudyAnswer({ userId, question: current, isCorrect: correct, manualReview: manual });
    } catch (err) {
      setSaveWarning(previous => [previous, err?.message || "回答結果を保存できませんでした。"].filter(Boolean).join(" "));
    } finally {
      setResults(previous => [...previous, { correct, manual }]);
      setSaving(false);
    }
  }

  function nextQuestion() {
    if (index + 1 >= pool.length) {
      setPhase("result");
      return;
    }
    setIndex(value => value + 1);
    setAnswer("");
    setSelectedOptions([]);
    setResult(null);
    setSaveWarning("");
  }

  const correctCount = results.filter(item => item.correct).length;
  const accuracy = results.length ? Math.round(correctCount / results.length * 100) : 0;

  if (phase === "setup") return <div className="screen-content study-screen">
    <p className="eyebrow">{weakOnly ? "REVIEW YOUR WEAK POINTS" : "FOCUS ON LEARNING"}</p><h1>{weakOnly ? "弱点問題" : "学習モード"}</h1><p className="muted">{weakOnly ? "間違えた問題や復習指定した問題を集中的に復習します。" : "登録した問題から、今の理解度に合わせて出題します。"}</p>
    <section className="study-setup-card">
      <strong>何問解きますか？</strong>
      <div className="count-grid">{[5,10,20,30,50,100,300].map(value => <button key={value} className={count === value ? "selected" : ""} onClick={() => setCount(value)}>{value}問</button>)}</div>
      <div className="study-filter-grid">
        <label>科目<select value={subjectFilter} onChange={event => { setSubjectFilter(event.target.value); setChapterFilter("all"); }}><option value="all">すべての科目</option>{subjects.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
        <label>章・単元<select value={chapterFilter} onChange={event => setChapterFilter(event.target.value)}><option value="all">すべての章</option>{chapters.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
        <label>難易度<select value={difficultyFilter} onChange={event => setDifficultyFilter(event.target.value)}><option value="all">すべて</option><option value="easy">易しい</option><option value="normal">普通</option><option value="hard">難しい</option></select></label>
      </div>
      <p className="study-hint">{poolLoading ? "問題を読み込んでいます..." : `現在の条件で ${filteredStudyPool.length.toLocaleString()} 問が出題対象です。`}</p>
      <label className="weak-only-toggle"><input type="checkbox" checked={weakOnly} onChange={e => setWeakOnly(e.target.checked)} />弱点問題だけから出題する</label>
      <p className="study-hint">通常学習でも、間違えた問題や復習指定した問題が出やすくなります。出題対象は登録済みの問題全体です。</p>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <button className="primary-button study-start-button" onClick={startStudy} disabled={loading || poolLoading}>{loading ? "問題を準備しています..." : "学習を開始する"} <Icon name="arrow" size={17} /></button>
    </section>
  </div>;

  if (phase === "result") return <div className="screen-content study-screen">
    <p className="eyebrow">SESSION COMPLETE</p><h1>学習結果</h1>
    <section className="study-result-card">
      <div className="result-ring" style={{ "--result-progress": accuracy + "%" }}><strong>{accuracy}<small>%</small></strong></div>
      <h2>{pool.length}問の学習が完了しました</h2>
      <p>正解 {correctCount}問 ・ 不正解 {results.length - correctCount}問</p>
      <div className="result-bar"><span style={{ width: accuracy + "%" }} /></div>
      <button className="primary-button study-start-button" onClick={() => setPhase("setup")}>もう一度学習する <Icon name="arrow" size={17} /></button>
    </section>
  </div>;

  if (!current) return <div className="screen-content study-screen"><p className="inline-error">問題を表示できませんでした。</p><button className="primary-button" onClick={() => setPhase("setup")}>戻る</button></div>;

  const answerText = data.correctAnswer ?? data.answer ?? (Array.isArray(data.correctAnswers) ? data.correctAnswers.join("、") : "");
  return <div className="screen-content study-screen">
    {sessionRestored && <p className="session-resume-note">前回中断した学習を復元しました。続きから再開できます。</p>}
    <div className="study-progress-head"><div><p className="eyebrow">STUDY SESSION</p><h1>問題を解こう</h1></div><span>{index + 1} / {pool.length}</span></div>
    <div className="study-progress-track"><span style={{ width: ((index + 1) / pool.length * 100) + "%" }} /></div>
    <article className="study-question-card">
      <div className="question-item-meta"><span>{data.category || data.subject || "未分類"}</span>{data.chapter && <span>{data.chapter}</span>}<span>{data.difficulty || "標準"}</span></div>
      <p className="study-question-text">{data.question || "問題文がありません"}</p>
      {(data.image || data.imageUrl) && <img className="study-question-image" src={data.image || data.imageUrl} alt="問題の参考画像" loading="lazy" /> }
      {(type === "single" || type === "multiple" || type === "ordering") && options.length > 0 ? <div className="study-options">
        {type === "ordering" && <p className="ordering-hint">正しい順番で選択してください。選択順がそのまま解答になります。</p>}
        {(type === "ordering" ? orderingOptions : options).map(option => {
          const selected = selectedOptions.includes(option.value);
          const orderNumber = selectedOptions.indexOf(option.value) + 1;
          return <button type="button" key={option.value} disabled={Boolean(result) || (type === "ordering" && selected)} className={selected ? "selected" : ""} onClick={() => {
            if (type === "single") setSelectedOptions([option.value]);
            else if (type === "ordering") setSelectedOptions(current => [...current, option.value]);
            else setSelectedOptions(current => selected ? current.filter(value => value !== option.value) : [...current, option.value]);
          }}><span className="option-indicator">{type === "ordering" ? (selected ? orderNumber : "＋") : selected ? "✓" : ""}</span>{option.label}</button>;
        })}
      </div> : <label className="study-answer-field"><span>あなたの解答</span><textarea value={answer} onChange={e => setAnswer(e.target.value)} disabled={Boolean(result)} rows={3} placeholder="答えを入力してください..." /></label>}
      {type === "ordering" && selectedOptions.length > 0 && !result && <button className="reset-order-button" onClick={() => setSelectedOptions([])}>順番をやり直す</button>}
      {!result ? <div className="study-answer-actions">
        <button className="unknown-answer-button" onClick={() => submitAnswer(true)} disabled={saving}>わからない</button>
        <button className="primary-button" onClick={() => submitAnswer(false)} disabled={saving}>{saving ? "採点中..." : "答え合わせ"} <Icon name="arrow" size={16} /></button>
      </div> : <div className={result.correct ? "study-feedback correct" : "study-feedback incorrect"}>
        <strong>{result.correct ? "正解です！" : result.manual ? "今回はパスしました" : "もう一度復習しましょう"}</strong>
        <p>正解：{Array.isArray(data.correctAnswers) ? data.correctAnswers.join("、") : answerText || "登録された正解がありません"}</p>
        {result.aiGrade && <div className="ai-grade-feedback">
          <small>AI採点 ・ {result.aiGrade.provider === "cloudflare" ? "Cloudflare AI" : result.aiGrade.provider === "groq" ? "Groq" : "Gemini"}{result.aiGrade.fallbackUsed ? "（自動切替）" : ""} ・ 評価 {result.aiGrade.score}/100</small>
          {result.aiGrade.feedback && <p>{result.aiGrade.feedback}</p>}
          {result.aiGrade.missingPoints.length > 0 && <ul>{result.aiGrade.missingPoints.map((point, pointIndex) => <li key={pointIndex}>{point}</li>)}</ul>}
        </div>}
        {(result.aiGrade?.explanation || data.explanation) && <div className="study-explanation"><b>解説</b><p>{result.aiGrade?.explanation || data.explanation}</p></div>}
        {saveWarning && <p className="save-warning">{saveWarning}</p>}
        <button className="primary-button" onClick={nextQuestion} disabled={saving}>{index + 1 >= pool.length ? "結果を見る" : "次の問題へ"} <Icon name="arrow" size={16} /></button>
      </div>}
    </article>
  </div>;
}


function MyPageScreen({ user, userId, theme, onThemeChange, isHost, onSignOut }) {
  const [dailyGoal, setDailyGoal] = useState(20);
  const [goalInput, setGoalInput] = useState("20");
  const [goalLoading, setGoalLoading] = useState(true);
  const [goalSaving, setGoalSaving] = useState(false);
  const [goalMessage, setGoalMessage] = useState("");
  const [memoryText, setMemoryText] = useState("");
  const [memoryLoading, setMemoryLoading] = useState(true);
  const [memorySaving, setMemorySaving] = useState(false);
  const [memoryMessage, setMemoryMessage] = useState("");
  const [hostData, setHostData] = useState(null);
  const [hostLoading, setHostLoading] = useState(false);
  const [hostError, setHostError] = useState("");
  const [hostUpdatedAt, setHostUpdatedAt] = useState("");
  const [limitDraft, setLimitDraft] = useState({ provider_rpm_limit: "", provider_tpm_limit: "", provider_rpd_limit: "", app_rpm_limit: "", app_tpm_limit: "", app_rpd_limit: "" });
  const [limitSaving, setLimitSaving] = useState(false);
  const [limitMessage, setLimitMessage] = useState("");
  const [proposalSaving, setProposalSaving] = useState(false);
  const [proposalMessage, setProposalMessage] = useState("");
  const [proposalActionId, setProposalActionId] = useState("");
  const [observationActionId, setObservationActionId] = useState("");
  useEffect(() => {
    let active = true;
    loadDailySummary(userId).then(summary => {
      if (!active) return;
      setDailyGoal(summary.dailyGoal);
      setGoalInput(String(summary.dailyGoal));
    }).catch(error => { if (active) setGoalMessage(error?.message || "目標を読み込めませんでした"); })
      .finally(() => { if (active) setGoalLoading(false); });
    return () => { active = false; };
  }, [userId]);
  useEffect(() => {
    let active = true;
    loadStudyMemory(userId).then(memory => {
      if (active) setMemoryText(memory);
    }).catch(error => {
      if (active) setMemoryMessage(error?.message || "学習メモを読み込めませんでした。");
    }).finally(() => { if (active) setMemoryLoading(false); });
    return () => { active = false; };
  }, [userId]);
  useEffect(() => {
    if (!hostData?.limits) return;
    setLimitDraft({
      provider_rpm_limit: hostData.limits.provider_rpm_limit ?? "",
      provider_tpm_limit: hostData.limits.provider_tpm_limit ?? "",
      provider_rpd_limit: hostData.limits.provider_rpd_limit ?? "",
      app_rpm_limit: hostData.limits.app_rpm_limit ?? "",
      app_tpm_limit: hostData.limits.app_tpm_limit ?? "",
      app_rpd_limit: hostData.limits.app_rpd_limit ?? ""
    });
  }, [hostData?.limits]);

  async function refreshHostDashboard(silent = false) {
    if (!isHost) return;
    if (!silent) setHostLoading(true);
    try {
      const data = await loadHostDashboard();
      setHostData(data);
      setHostUpdatedAt(data.generatedAt || new Date().toISOString());
      setHostError("");
    } catch (error) {
      setHostError(error?.message || "ホスト情報を読み込めませんでした。");
    } finally {
      if (!silent) setHostLoading(false);
    }
  }

  useEffect(() => {
    if (!isHost) return undefined;
    refreshHostDashboard();
    const interval = window.setInterval(() => refreshHostDashboard(true), 60_000);
    return () => window.clearInterval(interval);
  }, [isHost]);

  async function updateHostLimits(event) {
    event.preventDefault();
    if (limitSaving) return;
    setLimitSaving(true);
    setLimitMessage("");
    const payload = Object.fromEntries(Object.entries(limitDraft).map(([key, value]) => [
      key,
      value === "" ? null : Number(value)
    ]));
    try {
      const limits = await saveHostLimits(payload);
      setHostData(current => current ? { ...current, limits } : current);
      setLimitMessage("API利用上限を保存しました。");
    } catch (error) {
      setLimitMessage(error?.message || "API利用上限を保存できませんでした。");
    } finally {
      setLimitSaving(false);
    }
  }

  async function generateImprovementDrafts() {
    if (proposalSaving || !isHost) return;
    const observations = hostData?.observations || [];
    const prompt = buildImprovementPrompt(observations);
    if (!prompt) {
      setProposalMessage("改善対象となる未解決の観測がありません。");
      return;
    }
    setProposalSaving(true);
    setProposalMessage("");
    try {
      const response = await sendTutorMessage({ message: prompt, conversation: [] });
      const drafts = normalizeImprovementDrafts(response.answer, observations);
      if (!drafts.length) throw new Error("AIから有効な改善案を取得できませんでした。もう一度お試しください。");
      const saved = await saveImprovementProposals(drafts);
      await refreshHostDashboard(true);
      setProposalMessage(saved.length + "件の改善案を下書きとして保存しました。コードは変更されていません。");
    } catch (error) {
      setProposalMessage(error?.message || "改善案を生成できませんでした。");
    } finally {
      setProposalSaving(false);
    }
  }

  async function reviewImprovementObservation(observationId, status) {
    if (!isHost || observationActionId) return;
    setObservationActionId(observationId);
    setProposalMessage("");
    try {
      const observation = await updateImprovementObservationStatus({ observationId, status });
      setHostData(current => current ? {
        ...current,
        observations: (current.observations || []).map(row => row.id === observation.id ? observation : row)
      } : current);
      const label = status === "reviewed" ? "確認済み" : status === "resolved" ? "解決済み" : status === "ignored" ? "対象外" : "未確認";
      setProposalMessage("改善観測を「" + label + "」に更新しました。");
    } catch (error) {
      setProposalMessage(error?.message || "改善観測の状態を更新できませんでした。");
    } finally {
      setObservationActionId("");
    }
  }

  async function reviewImprovementProposal(proposalId, status) {
    if (!isHost || proposalActionId) return;
    setProposalActionId(proposalId);
    setProposalMessage("");
    try {
      const proposal = await updateImprovementProposalStatus({ proposalId, status });
      setHostData(current => current ? {
        ...current,
        proposals: (current.proposals || []).map(row => row.id === proposal.id ? proposal : row)
      } : current);
      const label = status === "approved" ? "承認" : status === "rejected" ? "却下" : "保留";
      setProposalMessage("改善案を" + label + "しました。コードは変更されていません。");
    } catch (error) {
      setProposalMessage(error?.message || "改善案の状態を更新できませんでした。");
    } finally {
      setProposalActionId("");
    }
  }

  async function updateStudyMemory(event) {
    event.preventDefault();
    if (memorySaving) return;
    setMemorySaving(true);
    setMemoryMessage("");
    try {
      await saveStudyMemory(userId, memoryText);
      setMemoryMessage("AIの学習メモを保存しました。");
    } catch (error) {
      setMemoryMessage(error?.message || "学習メモを保存できませんでした。");
    } finally { setMemorySaving(false); }
  }

  async function updateGoal(event) {
    event.preventDefault();
    if (goalSaving) return;
    const next = Number(goalInput);
    if (!Number.isInteger(next) || next < 1 || next > 300) {
      setGoalMessage("1〜300問の整数で入力してください。");
      return;
    }
    setGoalSaving(true);
    setGoalMessage("");
    try {
      const saved = await saveDailyGoal(userId, next);
      setDailyGoal(saved);
      setGoalInput(String(saved));
      setGoalMessage("今日の目標を保存しました。");
    } catch (error) {
      setGoalMessage(error?.message || "目標を保存できませんでした。");
    } finally { setGoalSaving(false); }
  }
  return <div className="screen-content mypage-screen">
    <p className="eyebrow">YOUR ACCOUNT</p><h1>マイページ</h1><p className="muted">アカウントとアプリの表示を設定します。</p>
    <section className="mypage-card account-card">
      <span className="mypage-card-icon"><Icon name="user" size={20} /></span>
      <div><small>ログイン中のアカウント</small><strong>{user.email || "メールアドレス未設定"}</strong></div>
    </section>
    <section className="mypage-card goal-settings-card">
      <div className="mypage-section-title"><strong>1日の学習目標</strong><small>毎日の目標問題数</small></div>
      <form className="daily-goal-form" onSubmit={updateGoal}>
        <label><span>目標問題数</span><div className="daily-goal-input-wrap"><input type="number" min="1" max="300" step="1" value={goalInput} onChange={event => setGoalInput(event.target.value)} disabled={goalLoading || goalSaving} /><span>問 / 日</span></div></label>
        <button className="primary-button" disabled={goalLoading || goalSaving}>{goalLoading ? "読み込み中..." : goalSaving ? "保存中..." : "目標を保存"}</button>
      </form>
      <p className="goal-settings-message" role="status">{goalMessage || `現在の目標：1日 ${dailyGoal} 問`}</p>
    </section>
    <section className="mypage-card study-memory-card">
      <div className="mypage-section-title"><strong>AIの学習メモ</strong><small>あなたの説明・学習の好み</small></div>
      <p className="memory-help">「数学は基礎から説明してほしい」など、StudyAIに覚えておいてほしい学習上の希望を保存できます。チャットで「覚えて」と伝えた内容も反映されます。</p>
      <form onSubmit={updateStudyMemory}>
        <textarea value={memoryText} onChange={event => setMemoryText(event.target.value)} rows={4} maxLength={3000} disabled={memoryLoading || memorySaving} placeholder="例：数学は公式の意味から説明し、最後に例題を出してほしい。" />
        <div className="memory-actions"><small>{memoryText.length}/3000</small><button className="primary-button" disabled={memoryLoading || memorySaving}>{memoryLoading ? "読み込み中..." : memorySaving ? "保存中..." : "学習メモを保存"}</button></div>
      </form>
      <p className="goal-settings-message" role="status">{memoryMessage}</p>
    </section>
    <section className="mypage-card">
      <div className="mypage-section-title"><strong>テーマ設定</strong><small>{isHost ? "ホストテーマ" : "表示モード"}</small></div>
      {isHost ? <div className="theme-locked"><span className="theme-preview purple-preview" />ホスト専用パープルテーマが適用されます</div> :
        <div className="theme-choice">
          <button className={theme === "light" ? "selected" : ""} onClick={() => onThemeChange("light")}><span className="theme-preview light-preview" />ライト</button>
          <button className={theme === "dark" ? "selected" : ""} onClick={() => onThemeChange("dark")}><span className="theme-preview dark-preview" />ダーク</button>
        </div>}
    </section>
    {isHost && <section className="host-dashboard-section">
      <div className="host-section-heading"><div><p className="eyebrow">HOST CONTROL</p><h2>StudyAI 管理</h2>{hostUpdatedAt && <small className="host-updated-at">最終更新 {new Date(hostUpdatedAt).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"})} ・ 60秒ごとに自動更新</small>}</div><div className="host-heading-actions"><span className="host-status-pill">HOST</span><button className="host-refresh-button" onClick={() => refreshHostDashboard()} disabled={hostLoading}>更新</button></div></div>
      {hostLoading ? <div className="host-loading">管理データを読み込んでいます...</div> : hostError ? <p className="host-error">{hostError}</p> : <>
        <div className="host-metric-grid">
          <article><small>Cloudflare Neurons推定値（直近100件）</small><strong>{Number(hostData?.totalNeurons || 0).toLocaleString(undefined,{maximumFractionDigits:2})}</strong></article>
          <article><small>AI入力トークン（直近100件）</small><strong>{Number(hostData?.providerPromptTokens || 0).toLocaleString()}</strong></article>
          <article><small>AI出力トークン（直近100件）</small><strong>{Number(hostData?.providerOutputTokens || 0).toLocaleString()}</strong></article>
          <article><small>成功リクエスト（直近100件）</small><strong>{Number(hostData?.successfulRequests || 0).toLocaleString()}</strong></article>
          <article><small>レポート数（直近50件）</small><strong>{hostData?.reports?.length || 0}</strong></article>
        </div>
        <div className="host-data-block"><div className="host-data-title"><strong>Cloudflare AI利用履歴</strong><small>直近100件</small></div>
          {hostData?.usage?.length ? hostData.usage.slice(0,12).map(row => <div className="host-log-row" key={row.event_id}><div><strong>{row.feature || "AI request"}</strong><small>{row.user_email || (row.user_id ? "ID " + row.user_id.slice(0,8) : "ユーザー不明")} ・ {row.model || "モデル不明"} ・ {new Date(row.created_at).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"})}</small></div><span>{Number(row.neurons || 0).toLocaleString(undefined,{maximumFractionDigits:2})} N</span></div>) : <p className="host-empty">まだ利用履歴がありません。</p>}
          {hostData?.usageError && <p className="host-error">{hostData.usageError}</p>}
        </div>
        <div className="host-data-block"><div className="host-data-title"><strong>AIプロバイダー利用履歴</strong><small>直近100件</small></div>
          {hostData?.providerUsage?.length ? hostData.providerUsage.slice(0,12).map(row => <div className="host-log-row" key={row.request_id}><div><strong>{row.feature || "AI request"}</strong><small>{row.user_email || (row.user_id ? "ID " + row.user_id.slice(0,8) : "ユーザー不明")} ・ {row.model || "モデル不明"} ・ {new Date(row.created_at).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"})}</small></div><span>{Number(row.prompt_tokens || 0).toLocaleString()} / {Number(row.output_tokens || 0).toLocaleString()} tok</span></div>) : <p className="host-empty">AIプロバイダーの利用履歴はありません。</p>}
        </div>
        {hostData?.limits && <div className="host-data-block"><div className="host-data-title"><strong>API利用上限</strong><small>ホスト設定</small></div>
          <form className="host-limit-form" onSubmit={updateHostLimits}>
            <div className="host-limit-editor">
              <label>Provider RPM<input type="number" min="1" max="10000" value={limitDraft.provider_rpm_limit} onChange={event => setLimitDraft(current => ({ ...current, provider_rpm_limit: event.target.value }))} placeholder="無制限" /></label>
              <label>Provider TPM<input type="number" min="1" max="10000000" value={limitDraft.provider_tpm_limit} onChange={event => setLimitDraft(current => ({ ...current, provider_tpm_limit: event.target.value }))} placeholder="無制限" /></label>
              <label>Provider RPD<input type="number" min="1" max="1000000" value={limitDraft.provider_rpd_limit} onChange={event => setLimitDraft(current => ({ ...current, provider_rpd_limit: event.target.value }))} placeholder="無制限" /></label>
              <label>App RPM<input type="number" min="1" max="100000" value={limitDraft.app_rpm_limit} onChange={event => setLimitDraft(current => ({ ...current, app_rpm_limit: event.target.value }))} placeholder="無制限" /></label>
              <label>App TPM<input type="number" min="1" max="50000000" value={limitDraft.app_tpm_limit} onChange={event => setLimitDraft(current => ({ ...current, app_tpm_limit: event.target.value }))} placeholder="無制限" /></label>
              <label>App RPD<input type="number" min="1" max="5000000" value={limitDraft.app_rpd_limit} onChange={event => setLimitDraft(current => ({ ...current, app_rpd_limit: event.target.value }))} placeholder="無制限" /></label>
            </div>
            <p className="host-limit-caption">空欄は上限なし。日次上限は日本時間の毎日0:00に自動更新されます。</p>
            <p className="host-limit-message" role="status">{limitMessage}</p>
            <button className="primary-button host-limit-save" disabled={limitSaving}>{limitSaving ? "保存中..." : "API利用上限を保存"}</button>
          </form>
        </div>}
        <div className="host-data-block"><div className="host-data-title"><strong>わからない言葉のレポート</strong><small>直近50件</small></div>
          {hostData?.reports?.length ? hostData.reports.slice(0,10).map(row => <div className="host-report-row" key={row.id}><strong>{row.phrase}</strong><small>{row.sender_email || "ユーザー"} ・ {row.source || "unknown"} ・ {new Date(row.created_at).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"})}</small></div>) : <p className="host-empty">レポートはありません。</p>}
          {hostData?.reportsError && <p className="host-error">{hostData.reportsError}</p>}
        </div>
        <div className="host-data-block"><div className="host-data-title"><strong>AI改善の観測</strong><small>直近50件</small></div>
          {hostData?.observations?.length ? hostData.observations.slice(0,8).map(row => <div className="host-report-row" key={row.id}><strong>{row.title}</strong><small>{row.priority || "通常"} ・ {row.status === "reviewed" ? "確認済み" : row.status === "resolved" ? "解決済み" : row.status === "ignored" ? "対象外" : "未確認"}</small><p>{row.summary}</p><div className="proposal-review-actions observation-review-actions">{row.status !== "reviewed" && <button type="button" disabled={Boolean(observationActionId)} onClick={() => reviewImprovementObservation(row.id, "reviewed")}>{observationActionId === row.id ? "更新中..." : "確認済み"}</button>}{row.status !== "resolved" && <button type="button" disabled={Boolean(observationActionId)} onClick={() => reviewImprovementObservation(row.id, "resolved")}>解決</button>}{row.status !== "ignored" && <button type="button" className="proposal-reject" disabled={Boolean(observationActionId)} onClick={() => reviewImprovementObservation(row.id, "ignored")}>対象外</button>}{row.status !== "detected" && <button type="button" className="proposal-reset" disabled={Boolean(observationActionId)} onClick={() => reviewImprovementObservation(row.id, "detected")}>未確認に戻す</button>}</div></div>) : <p className="host-empty">改善観測はありません。</p>}
          {hostData?.observationsError && <p className="host-error">{hostData.observationsError}</p>}
        </div>
        <div className="host-data-block"><div className="host-data-title"><strong>AI改善提案</strong><button className="host-refresh-button" onClick={generateImprovementDrafts} disabled={proposalSaving || hostLoading}>{proposalSaving ? "分析中..." : "改善案を生成"}</button></div><p className="host-limit-message" role="status">{proposalMessage}</p>
          {hostData?.proposals?.length ? hostData.proposals.slice(0,8).map(row => <div className="host-report-row" key={row.id}><strong>{row.title}</strong><small>{row.priority || "通常"} ・ リスク {row.risk_level || "未評価"} ・ {row.status === "approved" ? "承認済み" : row.status === "rejected" ? "却下" : row.status === "applied" ? "適用済み" : "下書き"}</small><p>{row.summary}</p>{Array.isArray(row.implementation_plan) && row.implementation_plan.length > 0 && <details><summary>実装計画</summary><ul>{row.implementation_plan.map((step,index) => <li key={index}>{step}</li>)}</ul></details>}{Array.isArray(row.test_plan) && row.test_plan.length > 0 && <details><summary>検証計画</summary><ul>{row.test_plan.map((step,index) => <li key={index}>{step}</li>)}</ul></details>}{row.status !== "applied" && <div className="proposal-review-actions">{row.status !== "approved" && <button type="button" disabled={Boolean(proposalActionId)} onClick={() => reviewImprovementProposal(row.id, "approved")}>{proposalActionId === row.id ? "更新中..." : "承認"}</button>}{row.status !== "rejected" && <button type="button" className="proposal-reject" disabled={Boolean(proposalActionId)} onClick={() => reviewImprovementProposal(row.id, "rejected")}>却下</button>}{row.status !== "draft" && <button type="button" className="proposal-reset" disabled={Boolean(proposalActionId)} onClick={() => reviewImprovementProposal(row.id, "draft")}>保留に戻す</button>}</div>}</div>) : <p className="host-empty">改善提案はありません。</p>}
        </div>
      </>}
    </section>}
    <section className="mypage-card account-actions">
      <strong>アカウント</strong>
      <button className="signout-button" onClick={onSignOut}>ログアウト</button>
    </section>
  </div>;
}

function PlaceholderScreen({ page, onNavigate, onSignOut }) {
  const info = {
    questions: ["問題一覧", "登録した問題を整理して、いつでも復習できます。", "問題を追加"],
    study: ["学習モード", "今日の目標に向けて、問題に取り組みましょう。", "学習を開始"],
    weak: ["弱点問題", "間違えた問題を集めて、理解できるまで復習します。", "学習を始める"],
    mypage: ["マイページ", "学習設定やアカウント情報を管理します。", "ホームに戻る"]
  }[page];
  return <div className="screen-content placeholder-screen">
    <p className="eyebrow">STUDYAI</p><h1>{info[0]}</h1><p className="muted">{info[1]}</p>
    <div className="coming-card"><BrandMark /><strong>新しい仕組みを構築中です</strong><p>この画面は旧プログラムを移植せず、独立した設計で順次実装します。</p><button className="primary-button" onClick={() => onNavigate(page === "mypage" ? "home" : "chat")}>{info[2]} <Icon name="arrow" size={17} /></button>{page === "mypage" && <button className="signout-button" onClick={onSignOut}>ログアウト</button>}</div>
  </div>;
}

export default function App() {
  const [activePage, setActivePage] = useState("home");
  const [weakStudyActive, setWeakStudyActive] = useState(false);
  const [weakStudyFilters, setWeakStudyFilters] = useState({ subject: "all", chapter: "all", difficulty: "all" });
  const [hasUnfinishedStudy, setHasUnfinishedStudy] = useState(false);
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem("studyai-theme") === "dark" ? "dark" : "light"; } catch { return "light"; } });
  useEffect(() => { try { localStorage.setItem("studyai-theme", theme); } catch { /* storage may be unavailable in private browsing */ } }, [theme]);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    const updateViewport = () => {
      const height = viewport?.height ?? window.innerHeight;
      const layoutHeight = window.innerHeight;
      root.style.setProperty("--studyai-viewport-height", `${Math.round(height)}px`);
      setKeyboardOpen(layoutHeight - height > 120);
    };
    updateViewport();
    viewport?.addEventListener("resize", updateViewport);
    window.addEventListener("resize", updateViewport);
    window.addEventListener("orientationchange", updateViewport);
    return () => {
      viewport?.removeEventListener("resize", updateViewport);
      window.removeEventListener("resize", updateViewport);
      window.removeEventListener("orientationchange", updateViewport);
      root.style.removeProperty("--studyai-viewport-height");
    };
  }, []);

  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    setHasUnfinishedStudy(Boolean(session?.user?.id && loadStudySession(session.user.id)?.phase === "study"));
  }, [session?.user?.id]);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return undefined;
    }
    let alive = true;
    let authEventReceived = false;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventReceived = true;
      if (alive) {
        setSession(nextSession);
        setAuthLoading(false);
      }
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (alive && !authEventReceived) {
        if (!error) setSession(data.session);
        setAuthLoading(false);
      }
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) console.error("StudyAI sign out failed:", error.message);
    setActivePage("home");
  }

  if (authLoading) return <main className="auth-screen"><div className="auth-loading"><BrandMark /><span>StudyAI を準備しています</span></div></main>;
  if (!session) return <AuthScreen configured={isSupabaseConfigured} />;

  const isHostAccount = session.user.app_metadata?.role === "host" || session.user.app_metadata?.is_host === true;

  function navigate(page) {
    setActivePage(page);
    if (page !== "weak") setWeakStudyActive(false);
    else setWeakStudyActive(false);
  }

  return <main className={["app-shell", activePage === "chat" ? "chat-shell" : "", activePage === "chat" && keyboardOpen ? "keyboard-open" : "", isHostAccount ? "host-shell" : theme === "dark" ? "dark-shell" : ""].filter(Boolean).join(" ")}>
    <div className={["app-frame", activePage === "chat" ? "chat-open" : "", isHostAccount ? "host-theme" : theme === "dark" ? "dark-theme" : ""].filter(Boolean).join(" ")}>
      {activePage === "chat" ? <ChatScreen userId={session.user.id} /> :
        activePage === "home" ? <HomeScreen onNavigate={navigate} userId={session.user.id} /> :
        activePage === "templates" ? <TemplateLibrary userId={session.user.id} onBack={() => navigate("home")} /> :
        activePage === "aiGenerate" ? <AIQuestionGenerator userId={session.user.id} onBack={() => navigate("home")} /> :
        activePage === "questions" ? <QuestionsScreen userId={session.user.id} /> :
        activePage === "study" ? <StudyScreen userId={session.user.id} onSessionStatusChange={setHasUnfinishedStudy} /> :
        activePage === "weak" ? (weakStudyActive ? <StudyScreen userId={session.user.id} initialWeakOnly={true} initialSubjectFilter={weakStudyFilters.subject} initialChapterFilter={weakStudyFilters.chapter} initialDifficultyFilter={weakStudyFilters.difficulty} onSessionStatusChange={setHasUnfinishedStudy} /> : <WeakQuestionsScreen userId={session.user.id} onStartReview={filters => { setWeakStudyFilters(filters); setWeakStudyActive(true); }} />) :
        activePage === "mypage" ? <MyPageScreen user={session.user} userId={session.user.id} theme={theme} onThemeChange={setTheme} isHost={isHostAccount} onSignOut={signOut} /> :
        <PlaceholderScreen page={activePage} onNavigate={navigate} onSignOut={signOut} />}
      <nav className="bottom-nav" aria-label="メインナビゲーション">
        {NAV_ITEMS.map(item => <button key={item.id} className={`nav-item ${activePage === item.id ? "active" : ""}`} onClick={() => navigate(item.id)} aria-current={activePage === item.id ? "page" : undefined}>
          <span className="nav-icon"><Icon name={item.icon} size={20} />{item.id === "study" && hasUnfinishedStudy && <i className="nav-status-dot" aria-label="中断中の学習があります" />}</span><span>{item.label}</span>
        </button>)}
      </nav>
    </div>
  </main>;
}
