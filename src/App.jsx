import { useEffect, useRef, useState } from "react";
import AuthScreen from "./auth/AuthScreen.jsx";
import { isSupabaseConfigured, supabase } from "./lib/supabase.js";
import { loadDailySummary } from "./lib/studyRepository.js";

const NAV_ITEMS = [
  { id: "home", label: "ホーム", icon: "home" },
  { id: "questions", label: "問題", icon: "layers" },
  { id: "study", label: "学習", icon: "book" },
  { id: "weak", label: "弱点", icon: "target" },
  { id: "mypage", label: "マイページ", icon: "user" }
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
  return <div className="brand-mark" aria-hidden="true"><span /><span /><span /></div>;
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
  useEffect(() => {
    let active = true;
    loadDailySummary(userId).then(data => { if (active) { setSummary(data); setSummaryError(""); } })
      .catch(error => { if (active) setSummaryError(error?.message || "学習データを読み込めませんでした"); });
    return () => { active = false; };
  }, [userId]);
  const progress = summary.dailyGoal > 0 ? Math.min(100, Math.round(summary.todayAnswered / summary.dailyGoal * 100)) : 0;
  return <div className="screen-content home-screen">
    <div className="welcome-row">
      <div><p className="eyebrow">YOUR LEARNING SPACE</p><h1>今日も、少しずつ。</h1><p className="muted">積み重ねが、理解につながります。</p></div>
      <BrandMark />
    </div>
    <section className="daily-card">
      <div className="daily-card-top"><span>今日の学習</span><span className="live-dot">TODAY</span></div>
      <div className="daily-progress-row"><strong>{summary.todayAnswered}<span> / {summary.dailyGoal}問</span></strong><span className="progress-caption">今日の目標</span></div>
      <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
      <div className="daily-card-bottom"><span>{summaryError ? "学習データを取得できません" : `登録問題 ${summary.totalQuestions.toLocaleString()}問`}</span><button className="text-action" onClick={() => onNavigate("study")}>学習を始める <Icon name="arrow" size={16} /></button></div>
    </section>
    <SectionHeading eyebrow="OVERVIEW" title="学習メニュー" />
    <div className="menu-grid">
      <button className="menu-tile tile-primary" onClick={() => onNavigate("study")}><span className="tile-icon"><Icon name="book" size={22} /></span><strong>学習モード</strong><small>問題を解いて理解を深める</small><Icon name="arrow" size={17} /></button>
      <button className="menu-tile" onClick={() => onNavigate("questions")}><span className="tile-icon"><Icon name="layers" size={22} /></span><strong>問題一覧</strong><small>登録した問題を確認する</small><Icon name="arrow" size={17} /></button>
      <button className="menu-tile" onClick={() => onNavigate("weak")}><span className="tile-icon"><Icon name="target" size={22} /></span><strong>弱点問題</strong><small>苦手な問題を重点的に</small><Icon name="arrow" size={17} /></button>
      <button className="menu-tile" onClick={() => onNavigate("chat")}><span className="tile-icon"><Icon name="spark" size={22} /></span><strong>AI チャット</strong><small>わからないことを質問する</small><Icon name="arrow" size={17} /></button>
    </div>
    <div className="section-heading history-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h2>最近の学習</h2></div></div>
    <div className="empty-panel"><span className="empty-icon"><Icon name="clock" size={20} /></span><strong>学習履歴はまだありません</strong><p>最初の問題に挑戦してみましょう。</p></div>
  </div>;
}

function ChatScreen() {
  const [messages, setMessages] = useState([{ role: "assistant", text: "こんにちは！StudyAIです。\n勉強でわからないことや、問題の解説など、気軽に質問してください。" }]);
  const [value, setValue] = useState("");
  const [thinking, setThinking] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  function sendMessage(event) {
    event.preventDefault();
    const text = value.trim();
    if (!text || thinking) return;
    setMessages(current => [...current, { role: "user", text }]);
    setValue("");
    setThinking(true);
    // AI provider integration is intentionally a separate implementation milestone.
    window.setTimeout(() => {
      setThinking(false);
      setMessages(current => [...current, { role: "assistant", text: "AI接続はこれから新しい仕組みとして実装します。質問内容は入力できました。" }]);
    }, 450);
  }

  return <section className="chat-screen" aria-label="AIチャット">
    <header className="chat-header">
      <div className="chat-heading"><div className="chat-avatar"><Icon name="spark" size={20} /></div><div><strong>StudyAI</strong><span><i /> 学習アシスタント</span></div></div>
      <button className="icon-button" aria-label="チャットメニュー"><Icon name="menu" /></button>
    </header>
    <div className="chat-messages" ref={listRef}>
      <div className="chat-date">NEW CONVERSATION</div>
      {messages.map((message, index) => <div className={`message-row ${message.role}`} key={index}>
        {message.role === "assistant" && <div className="message-avatar"><Icon name="spark" size={15} /></div>}
        <div className="message-bubble">{message.text}</div>
      </div>)}
      {thinking && <div className="message-row assistant"><div className="message-avatar"><Icon name="spark" size={15} /></div><div className="message-bubble thinking"><i /><i /><i /></div></div>}
    </div>
    <div className="chat-compose-wrap">
      <form className="chat-compose" onSubmit={sendMessage}>
        <input ref={inputRef} value={value} onChange={event => setValue(event.target.value)} placeholder="メッセージを入力..." aria-label="メッセージ" />
        <button className="send-button" type="submit" disabled={!value.trim() || thinking} aria-label="送信"><Icon name="send" size={18} /></button>
      </form>
      <div className="compose-hint">StudyAI は回答を間違えることがあります。大切な内容は確認してください。</div>
    </div>
  </section>;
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
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return undefined;
    }
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (alive) {
        if (!error) setSession(data.session);
        setAuthLoading(false);
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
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

  function navigate(page) {
    setActivePage(page);
  }

  return <main className="app-shell">
    <div className="app-frame">
      {activePage === "chat" ? <ChatScreen /> :
        activePage === "home" ? <HomeScreen onNavigate={navigate} userId={session.user.id} /> :
        <PlaceholderScreen page={activePage} onNavigate={navigate} onSignOut={signOut} />}
      {activePage !== "chat" && <button className="floating-ai" onClick={() => navigate("chat")} aria-label="AIチャットを開く"><Icon name="spark" size={22} /></button>}
      <nav className="bottom-nav" aria-label="メインナビゲーション">
        {NAV_ITEMS.map(item => <button key={item.id} className={`nav-item ${activePage === item.id ? "active" : ""}`} onClick={() => navigate(item.id)} aria-current={activePage === item.id ? "page" : undefined}>
          <span className="nav-icon"><Icon name={item.icon} size={20} /></span><span>{item.label}</span>
        </button>)}
      </nav>
    </div>
  </main>;
}
