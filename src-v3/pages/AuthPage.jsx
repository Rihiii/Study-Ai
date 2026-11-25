import { useState } from 'react'
import Icon from '../components/Icon.jsx'
import { authRepository } from '../data/authRepository.js'

export default function AuthPage({ configured = true, initialMessage = '' }) {
  const [mode, setMode] = useState('signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState(initialMessage)
  const [isError, setIsError] = useState(Boolean(initialMessage))
  const [loading, setLoading] = useState(false)

  const isSignUp = mode === 'signup'

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!configured || loading) return
    setLoading(true)
    setMessage('')
    setIsError(false)

    try {
      if (isSignUp) {
        const result = await authRepository.signUp(email, password)
        if (result.session) {
          setMessage('アカウントを作成しました。')
        } else {
          setMessage('登録を受け付けました。確認メールをチェックしてください。')
        }
      } else {
        await authRepository.signIn(email, password)
      }
    } catch (error) {
      setIsError(true)
      setMessage(error?.message || '認証に失敗しました。')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="v3-auth-page">
      <section className="v3-auth-card">
        <div className="v3-auth-brand">
          <span className="v3-auth-brand-mark"><Icon name="sparkles" size={22} /></span>
          <span className="v3-section-kicker">YOUR PERSONAL LEARNING SPACE</span>
          <h1>StudyAI</h1>
          <p>自分のペースで学び、理解を深めよう。</p>
        </div>

        {configured ? (
          <>
            <div className="v3-auth-heading">
              <h2>{isSignUp ? 'アカウント作成' : 'ログイン'}</h2>
              <p>{isSignUp ? '学習データをあなたのアカウントに保存します。' : '保存した問題と学習記録に戻ります。'}</p>
            </div>

            <form className="v3-auth-form" onSubmit={handleSubmit}>
              <label htmlFor="v3-auth-email">メールアドレス</label>
              <input
                id="v3-auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="example@email.com"
                required
              />

              <label htmlFor="v3-auth-password">パスワード</label>
              <input
                id="v3-auth-password"
                type="password"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="パスワード"
                minLength={6}
                required
              />

              <button type="submit" className="v3-auth-submit" disabled={loading}>
                {loading ? '処理中…' : isSignUp ? 'アカウントを作成' : 'ログイン'}
              </button>
            </form>

            {message && (
              <p className={'v3-auth-message' + (isError ? ' is-error' : '')} role="status">
                {message}
              </p>
            )}

            <div className="v3-auth-switch">
              <span>{isSignUp ? 'すでにアカウントをお持ちですか？' : 'アカウントをお持ちでないですか？'}</span>
              <button
                type="button"
                onClick={() => {
                  setMode(isSignUp ? 'login' : 'signup')
                  setMessage('')
                  setIsError(false)
                }}
              >
                {isSignUp ? 'ログインはこちら' : '新規登録はこちら'}
              </button>
            </div>
          </>
        ) : (
          <div className="v3-auth-config-notice" role="status">
            <h2>接続設定を確認しています。</h2>
            <p>Supabaseの接続情報が設定されると、ログイン・新規登録を利用できます。</p>
          </div>
        )}
      </section>
    </main>
  )
}
