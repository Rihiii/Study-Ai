import { useState } from "react";
import { supabase } from "../lib/supabase.js";

export default function AuthScreen({ configured }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [resetBusy, setResetBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const result = mode === "signin"
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      if (result.error) throw result.error;
      if (mode === "signup" && !result.data.session) {
        setMessage("確認メールを送信しました。メール内の案内に従って登録を完了してください。");
      }
    } catch (error) {
      setMessage(error?.message || "認証に失敗しました。入力内容を確認してください。");
    } finally {
      setBusy(false);
    }
  }

  async function sendPasswordReset() {
    if (!supabase || resetBusy) return;
    if (!email.trim()) { setMessage("先にメールアドレスを入力してください。"); return; }
    setResetBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin
      });
      if (error) throw error;
      setMessage("パスワード再設定の案内をメールで送信しました。");
    } catch (error) {
      setMessage(error?.message || "再設定メールを送信できませんでした。");
    } finally { setResetBusy(false); }
  }

  return <main className="auth-screen">
    <div className="auth-panel">
      <div className="brand-mark" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M24 4v5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/><circle cx="24" cy="3.5" r="2.2" fill="#8fe0ad"/><rect x="7" y="11" width="34" height="29" rx="10" fill="none" stroke="currentColor" strokeWidth="2.4"/><rect x="13" y="20" width="8" height="8" rx="3.5" fill="#8fe0ad"/><rect x="27" y="20" width="8" height="8" rx="3.5" fill="#8fe0ad"/><path d="M17 33c2 2.2 4.3 3.2 7 3.2s5-1 7-3.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></div>
      <p className="eyebrow">YOUR LEARNING SPACE</p>
      <h1>StudyAI</h1>
      <p className="auth-lead">学びを、もっと自分らしく。</p>
      {!configured ? <div className="config-notice">
        <strong>接続設定が必要です</strong>
        <p>VITE_SUPABASE_URL と VITE_SUPABASE_PUBLISHABLE_KEY を開発・公開環境に設定すると、既存アカウントでログインできます。</p>
      </div> : <>
        <div className="auth-tabs">
          <button type="button" className={mode === "signin" ? "selected" : ""} onClick={() => { setMode("signin"); setMessage(""); }}>ログイン</button>
          <button type="button" className={mode === "signup" ? "selected" : ""} onClick={() => { setMode("signup"); setMessage(""); }}>新規登録</button>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <label>メールアドレス<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" /></label>
          <label>パスワード<input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={e => setPassword(e.target.value)} placeholder="6文字以上" /></label>
          <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? "処理中..." : mode === "signin" ? "ログインする" : "アカウントを作成"} <span aria-hidden="true">→</span></button>
        </form>
        {mode === "signin" && <button type="button" className="auth-forgot-button" onClick={sendPasswordReset} disabled={resetBusy}>{resetBusy ? "送信中..." : "パスワードを忘れた場合"}</button>}
        {message && <p className="auth-message" role="status">{message}</p>}
      </>}
      <p className="auth-footnote">あなたの学習データはアカウントごとに管理されます。</p>
    </div>
  </main>;
}
