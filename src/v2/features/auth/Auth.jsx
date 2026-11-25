
import { useState } from 'react'
import { supabase } from '../../../supabase'
import './Auth.css'

function Auth({ onLogin }) {
  const [isSignUp, setIsSignUp] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
        })

        if (error) throw error

        if (data.session) {
          onLogin?.()
        } else {
          setMessage('登録できたよ！確認メールをチェックしてね。')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (error) throw error

        onLogin?.()
      }
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>StudyAI</h1>
        <h2>{isSignUp ? '新規登録' : 'ログイン'}</h2>

        <form onSubmit={handleSubmit}>
          <label>メールアドレス</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="example@email.com"
            required
          />

          <label>パスワード</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="パスワード"
            required
          />

          <button type="submit" disabled={loading}>
            {loading
              ? '処理中...'
              : isSignUp
                ? 'アカウントを作成'
                : 'ログイン'}
          </button>
        </form>

        {message && <p>{message}</p>}

        <p>
          {isSignUp
            ? 'すでにアカウントを持っている？'
            : 'アカウントを持っていない？'}
        </p>

        <button
          type="button"
          onClick={() => {
            setIsSignUp(!isSignUp)
            setMessage('')
          }}
        >
          {isSignUp ? 'ログインはこちら' : '新規登録はこちら'}
        </button>
      </div>
    </div>
  )
}

export default Auth
