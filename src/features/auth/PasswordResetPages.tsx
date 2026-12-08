// パスワードを忘れたとき（2026-12-07）
// S-02a 再設定のメールを頼む画面 → メールのリンク → S-02b 新しいパスワードを決める画面
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { failureCode, sendPasswordReset, updatePassword } from './authApi'
import { authErrorMessage, checkNewPassword, looksLikeEmail } from './authModel'
import { Captcha } from './Captcha'
import { captchaProblem, captchaSiteKey } from './captchaModel'
import { NEW_PASSWORD_HINT, PasswordInput } from './PasswordInput'
import { useSession } from './useSession'
import styles from './Auth.module.css'

const CAPTCHA_KEY = captchaSiteKey()

/** S-02a 再設定のメールを頼む。登録されていないアドレスでも同じ表示にする（他人が登録の有無を調べられないように） */
export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // ロボットよけ（鍵があるときだけ）。再設定のメールの連打を防ぐ
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaRound, setCaptchaRound] = useState(0)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    if (!looksLikeEmail(email)) {
      setError('メールアドレスの形になっていません')
      return
    }
    const waiting = captchaProblem(CAPTCHA_KEY !== null, captchaToken)
    if (waiting) {
      setError(waiting)
      return
    }
    const token = captchaToken ?? undefined
    setCaptchaToken(null)
    setCaptchaRound((n) => n + 1)
    setBusy(true)
    try {
      await sendPasswordReset(email, token)
      setSent(true)
    } catch (err) {
      setError(authErrorMessage(failureCode(err), 'メールを送れませんでした。時間をおいて試してください'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page">
      <div className={styles.box}>
        <h1>パスワードの再設定</h1>
        {sent ? (
          <div className={styles.notice}>
            <p>
              <strong>{email.trim()}</strong> が登録されていれば、再設定のメールが届きます。メールのリンクを押して、新しいパスワードを決めてください。
            </p>
            <p className="sub">届かないときは、迷惑メールのフォルダも見てください。</p>
          </div>
        ) : (
          <form className={styles.form} onSubmit={submit} noValidate>
            <p className="sub">登録したメールアドレスを入れてください。再設定のためのメールを送ります。</p>
            <div className={styles.field}>
              <label htmlFor="email">メールアドレス</label>
              <input
                id="email"
                type="email"
                value={email}
                autoComplete="email"
                autoCapitalize="none"
                inputMode="email"
                disabled={busy}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            {CAPTCHA_KEY && <Captcha siteKey={CAPTCHA_KEY} onToken={setCaptchaToken} resetKey={captchaRound} />}
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <button type="submit" className={styles.wide} disabled={busy}>
              {busy ? '送っています…' : '再設定のメールを送る'}
            </button>
          </form>
        )}
        <div className={styles.links}>
          <Link to="/login">ログイン画面に戻る</Link>
        </div>
      </div>
    </main>
  )
}

/**
 * S-02b 新しいパスワードを決める。再設定のメールのリンクから、ログインした状態で来る。
 * ログイン済みでも来られるようにするため、門番（GuestOnly・AuthGuard）は付けない
 */
export const ResetPasswordPage = () => {
  const navigate = useNavigate()
  const { session, loading } = useSession()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) return null

  if (!session) {
    return (
      <main className="page">
        <div className={styles.box}>
          <h1>リンクが使えません</h1>
          <p>リンクの期限が切れたか、すでに使われています。もう一度、再設定のメールを送ってください。</p>
          <div className={styles.links}>
            <Link to="/forgot-password">再設定のメールを送る</Link>
            <Link to="/login">ログイン画面に戻る</Link>
          </div>
        </div>
      </main>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const problem = checkNewPassword(password, session.user.email ?? '', confirm)
    if (problem) {
      setError(problem)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await updatePassword(password)
      navigate('/maps', { replace: true })
    } catch (err) {
      setError(authErrorMessage(failureCode(err), 'パスワードを変えられませんでした。時間をおいて試してください'))
      setBusy(false)
    }
  }

  return (
    <main className="page">
      <div className={styles.box}>
        <h1>新しいパスワード</h1>
        <form className={styles.form} onSubmit={submit} noValidate>
          <p className="sub">{session.user.email} の新しいパスワードを決めてください。</p>
          <PasswordInput
            label="新しいパスワード"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            disabled={busy}
            hint={NEW_PASSWORD_HINT}
          />
          <PasswordInput label="新しいパスワード（確認用）" value={confirm} onChange={setConfirm} autoComplete="new-password" disabled={busy} />
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button type="submit" className={styles.wide} disabled={busy}>
            {busy ? '変えています…' : 'このパスワードにする'}
          </button>
        </form>
      </div>
    </main>
  )
}
