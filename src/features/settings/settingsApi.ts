// 設定画面のSupabaseの呼び出し（基本設計書 5章・詳細設計書 7章）
import { db } from '../../lib/supabase'

/**
 * アカウントを削除する。画面からは直接消せないので、Edge Function（delete-account）に頼む。
 * 誰を消すかはログイン中の証明（トークン）からEdge Functionが決める。画面からidは渡さない
 */
export const deleteAccount = async (): Promise<void> => {
  const { data, error } = await db().functions.invoke<{ ok: boolean }>('delete-account', { method: 'POST' })
  if (error) throw error
  if (!data?.ok) throw new Error('delete-account failed')
}

/** ログアウト。アカウント削除のあとは、サーバー側のログイン情報がもうないので、この端末の分だけ消す */
export const signOut = async (scope: 'global' | 'local' = 'global'): Promise<void> => {
  await db().auth.signOut({ scope })
}

/** 白紙のガイドを出すかを保存する（ログイン情報のメモ欄 user_metadata の show_guide） */
export const saveShowGuide = async (on: boolean): Promise<void> => {
  const { error } = await db().auth.updateUser({ data: { show_guide: on } })
  if (error) throw error
}
