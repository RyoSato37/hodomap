// ログイン・登録・パスワード再設定のSupabaseの呼び出し（S-02）
// 失敗したときは、Supabaseのエラーの種類（code）を AuthFailure に入れて投げる。日本語にするのは画面側（authErrorMessage）
import { db } from '../../lib/supabase'

export class AuthFailure extends Error {
  readonly code: string | undefined

  constructor(code: string | undefined) {
    super(code ?? 'auth failed')
    this.code = code
  }
}

const fail = (error: { code?: string } | null): void => {
  if (error) throw new AuthFailure(error.code)
}

/** 戻り先は、今開いているアドレス（開発中は localhost、公開後は公開URL）。SupabaseのRedirect URLsに登録が必要 */
const urlFor = (path: string): string => `${window.location.origin}${path}`

export const signInWithGoogle = async (): Promise<void> => {
  const { error } = await db().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: urlFor('/maps') } })
  fail(error)
}

// captchaToken＝ロボットよけ（Turnstile）の合言葉。ロボットよけを使っていないときは undefined のままでよい

export const signInWithPassword = async (email: string, password: string, captchaToken?: string): Promise<void> => {
  const { error } = await db().auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken } })
  fail(error)
}

/**
 * 新しく登録する。確認メールのリンクを押すまでログインはできない（Supabaseの「メール確認」をオンにしている）。
 * すでに登録済みのアドレスでも、Supabaseはエラーにせず同じ返事をする（他人が「このアドレスは登録済みか」を調べられないように）
 */
export const signUp = async (email: string, password: string, captchaToken?: string): Promise<void> => {
  const { error } = await db().auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: urlFor('/maps'), captchaToken },
  })
  fail(error)
}

/** 登録の確認メールをもう一度送る */
export const resendConfirmation = async (email: string, captchaToken?: string): Promise<void> => {
  const { error } = await db().auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: urlFor('/maps'), captchaToken } })
  fail(error)
}

/** パスワード再設定のメールを送る。リンクを押すと /reset-password に、ログインした状態で戻ってくる */
export const sendPasswordReset = async (email: string, captchaToken?: string): Promise<void> => {
  const { error } = await db().auth.resetPasswordForEmail(email.trim(), { redirectTo: urlFor('/reset-password'), captchaToken })
  fail(error)
}

/** ログイン中の人のパスワードを決める・変える（再設定の画面と設定画面で使う） */
export const updatePassword = async (password: string): Promise<void> => {
  const { error } = await db().auth.updateUser({ password })
  fail(error)
}

/** 投げられたものから、エラーの種類を取り出す */
export const failureCode = (e: unknown): string | undefined => (e instanceof AuthFailure ? e.code : undefined)
