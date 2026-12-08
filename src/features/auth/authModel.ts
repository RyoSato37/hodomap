// ログイン・登録・パスワード再設定（S-02）の、画面に依存しない処理
// 方針（2026-12-07決定）：ログインは「見慣れていて使いやすい」ことを優先し、Google＋メールアドレスとパスワードにする

/** パスワードの長さ。上限72はSupabaseが使う保存方式（bcrypt）が72バイトまでしか見ないため */
export const MIN_PASSWORD = 8
export const MAX_PASSWORD = 72

/**
 * よく使われるパスワード（8文字以上のもの）。
 * 「よそで漏れたパスワードを弾く」機能はSupabaseの有料プランだけなので、代わりに最低限ここで弾く
 */
const COMMON_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  'passw0rd',
  'p@ssw0rd',
  '12345678',
  '123456789',
  '1234567890',
  '12341234',
  '87654321',
  '11111111',
  '00000000',
  'qwertyui',
  'qwertyuiop',
  'qwerty123',
  '1q2w3e4r',
  '1qaz2wsx',
  'asdfghjk',
  'zxcvbnm1',
  'abc12345',
  'abcd1234',
  'iloveyou',
  'sunshine',
  'princess',
  'football',
  'baseball',
  'welcome1',
  'admin123',
  'letmein1',
])

/** メールアドレスの形かどうか（細かい判定はSupabaseに任せる。明らかな打ち間違いだけ先に知らせる） */
export const looksLikeEmail = (email: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

/**
 * 新しいパスワードの点検。問題がなければnull、あれば画面に出す文を返す。
 * confirm を渡したときは、確認用の入力と同じかも確かめる
 */
export const checkNewPassword = (password: string, email: string, confirm?: string): string | null => {
  if (password.length === 0) return 'パスワードを入れてください'
  if (password.length < MIN_PASSWORD) return `パスワードは${MIN_PASSWORD}文字以上にしてください`
  if (new TextEncoder().encode(password).length > MAX_PASSWORD) return 'パスワードが長すぎます（半角で72文字まで）'

  const lower = password.toLowerCase()
  if (COMMON_PASSWORDS.has(lower) || /^(.)\1+$/.test(password)) {
    return 'よく使われていて推測されやすいパスワードです。別のものにしてください'
  }
  const local = email.trim().toLowerCase().split('@')[0] ?? ''
  if (local.length >= 4 && lower.includes(local)) {
    return 'メールアドレスと似ていないパスワードにしてください'
  }
  if (confirm !== undefined && confirm !== password) return '確認用のパスワードが一致しません'
  return null
}

/** Supabaseのエラーの種類（code）を、画面に出す日本語にする。知らない種類なら fallback を使う */
export const authErrorMessage = (code: string | undefined, fallback: string): string => {
  switch (code) {
    case 'invalid_credentials':
      return 'メールアドレスかパスワードが違います'
    case 'email_not_confirmed':
      return '登録の確認がまだ終わっていません。届いたメールのリンクを押してください'
    case 'weak_password':
      return 'パスワードが弱すぎます。もっと長く、推測されにくいものにしてください'
    case 'same_password':
      return '今と同じパスワードです。別のものにしてください'
    case 'over_email_send_rate_limit':
      return 'メールを送る回数の上限に達しました。しばらく時間をおいて試してください'
    case 'over_request_rate_limit':
      return '試した回数が多すぎます。しばらく時間をおいて試してください'
    case 'email_address_invalid':
      return 'このメールアドレスは使えません。ほかのアドレスを試してください'
    case 'captcha_failed':
      return 'ロボットよけの確認がうまくいきませんでした。ページを開き直して試してください'
    case 'signup_disabled':
      return '今は新しい登録を受け付けていません'
    default:
      return fallback
  }
}
