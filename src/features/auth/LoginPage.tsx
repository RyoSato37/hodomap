// S-02 ログイン画面と新規登録画面（2026-12-07作り直し）
// 「Googleで続ける」＋メールアドレスとパスワード。見慣れた形を優先する（作業工程ページ「決めたこと 2026-12-07」）
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { failureCode, resendConfirmation, signInWithGoogle, signInWithPassword, signUp } from './authApi'
import { authErrorMessage, checkNewPassword, looksLikeEmail } from './authModel'
import { Captcha } from './Captcha'
import { captchaProblem, captchaSiteKey } from './captchaModel'
import { NEW_PASSWORD_HINT, PasswordInput } from './PasswordInput'
import styles from './Auth.module.css'

type Mode = 'login' | 'signup'

const CAPTCHA_KEY = captchaSiteKey()

export const LoginPage = ({ mode }: { mode: Mode }) => {
  const isSignup = mode === 'signup'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** 確認メールを送ったあと（登録した／未確認でログインしようとした） */
  const [needsConfirm, setNeedsConfirm] = useState<'sent' | 'not-confirmed' | null>(null)
  const [resent, setResent] = useState(false)
  // ロボットよけ（鍵があるときだけ）。合言葉は1回しか使えないので、送るたびに取り直す
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaRound, setCaptchaRound] = useState(0)
  const takeToken = (): string | undefined => {
    const t = captchaToken ?? undefined
    setCaptchaToken(null)
    setCaptchaRound((n) => n + 1)
    return t
  }

  const google = async () => {
    setError(null)
    try {
      await signInWithGoogle()
    } catch (e) {
      setError(authErrorMessage(failureCode(e), 'Googleでのログインを始められませんでした'))
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    if (!looksLikeEmail(email)) {
      setError('メールアドレスの形になっていません')
      return
    }
    if (isSignup) {
      const problem = checkNewPassword(password, email, confirm)
      if (problem) {
        setError(problem)
        return
      }
    } else if (password.length === 0) {
      setError('パスワードを入れてください')
      return
    }
    const waiting = captchaProblem(CAPTCHA_KEY !== null, captchaToken)
    if (waiting) {
      setError(waiting)
      return
    }

    setBusy(true)
    try {
      if (isSignup) {
        await signUp(email, password, takeToken())
        setNeedsConfirm('sent')
      } else {
        // 成功するとログイン状態になり、門番（GuestOnly）が /maps へ移す
        await signInWithPassword(email, password, takeToken())
      }
    } catch (err) {
      const code = failureCode(err)
      if (code === 'email_not_confirmed') setNeedsConfirm('not-confirmed')
      else setError(authErrorMessage(code, isSignup ? '登録できませんでした。時間をおいて試してください' : 'ログインできませんでした。時間をおいて試してください'))
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    setError(null)
    const waiting = captchaProblem(CAPTCHA_KEY !== null, captchaToken)
    if (waiting) {
      setError(waiting)
      return
    }
    try {
      await resendConfirmation(email, takeToken())
      setResent(true)
    } catch (err) {
      setError(authErrorMessage(failureCode(err), 'メールを送れませんでした。時間をおいて試してください'))
    }
  }

  if (needsConfirm) {
    return (
      <main className="page">
        <div className={styles.box}>
          <h1>メールを確認してください</h1>
          <div className={styles.notice}>
            <p>
              {needsConfirm === 'sent' ? '確認のメールを送りました。' : '登録の確認がまだ終わっていません。'}
              <strong>{email.trim()}</strong> に届いたメールのリンクを押すと、
              {needsConfirm === 'sent' ? '登録が終わってそのまま使い始められます。' : 'ログインできるようになります。'}
            </p>
            <p className="sub">届かないときは、迷惑メールのフォルダも見てください。</p>
          </div>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          {CAPTCHA_KEY && !resent && <Captcha siteKey={CAPTCHA_KEY} onToken={setCaptchaToken} resetKey={captchaRound} />}
          <div className={styles.links}>
            {resent ? (
              <span>もう一度送りました。</span>
            ) : (
              <button type="button" className={styles.textButton} onClick={() => void resend()}>
                確認のメールをもう一度送る
              </button>
            )}
            <Link to="/login" onClick={() => setNeedsConfirm(null)}>
              ログイン画面に戻る
            </Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="page">
      <div className={styles.box}>
        <h1>{isSignup ? '新しく登録' : 'ログイン'}</h1>

        <button type="button" className={styles.wide} onClick={() => void google()}>
          Googleで続ける
        </button>

        <p className={styles.divider}>またはメールアドレスで</p>

        <form className={styles.form} onSubmit={submit} noValidate>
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
          <PasswordInput
            label="パスワード"
            value={password}
            onChange={setPassword}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            disabled={busy}
            hint={isSignup ? NEW_PASSWORD_HINT : undefined}
          />
          {isSignup && (
            <PasswordInput label="パスワード（確認用）" value={confirm} onChange={setConfirm} autoComplete="new-password" disabled={busy} />
          )}
          {CAPTCHA_KEY && <Captcha siteKey={CAPTCHA_KEY} onToken={setCaptchaToken} resetKey={captchaRound} />}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button type="submit" className={styles.wide} disabled={busy}>
            {busy ? (isSignup ? '登録しています…' : 'ログインしています…') : isSignup ? '登録する' : 'ログイン'}
          </button>
        </form>

        <div className={styles.links}>
          {isSignup ? (
            <span>
              登録済みの方は <Link to="/login">ログイン</Link>
            </span>
          ) : (
            <>
              <Link to="/forgot-password">パスワードを忘れた方</Link>
              <span>
                はじめての方は <Link to="/signup">新しく登録</Link>
              </span>
            </>
          )}
        </div>

        <p className="sub">
          続けると<Link to="/terms">利用規約</Link>と<Link to="/privacy">プライバシーポリシー</Link>
          に同意したものとみなします。
        </p>
      </div>
    </main>
  )
}
