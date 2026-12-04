import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../../lib/supabase'

/** S-02 ログイン画面。Googleログイン／メールのリンク（パスワードなし） */
export const LoginPage = () => {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const redirectTo = `${window.location.origin}/maps`

  const loginWithGoogle = async () => {
    setError(null)
    const { error } = await db().auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
    if (error) setError('Googleでのログインに失敗しました')
  }

  const sendLink = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const { error } = await db().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })
    if (error) setError('メールを送れませんでした。時間をおいて試してください')
    else setSent(true)
  }

  return (
    <main className="page">
      <h1>ログイン</h1>
      <button type="button" onClick={loginWithGoogle}>
        Googleでログイン
      </button>

      <p className="sub">またはメールアドレスで</p>
      {sent ? (
        <p>メールを確認してください。届いたリンクを押すとログインできます。</p>
      ) : (
        <form onSubmit={sendLink}>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            aria-label="メールアドレス"
          />{' '}
          <button type="submit">ログイン用のリンクを送る</button>
        </form>
      )}
      {error && <p style={{ color: 'var(--color-danger)' }}>{error}</p>}

      <p className="sub">
        続けると<Link to="/terms">利用規約</Link>と<Link to="/privacy">プライバシーポリシー</Link>
        に同意したものとみなします。
      </p>
    </main>
  )
}
