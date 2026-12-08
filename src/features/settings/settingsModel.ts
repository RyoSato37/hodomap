// 設定画面（S-06）の、画面に依存しない処理

/** アカウント削除のボタンを押せるようにするために、入力してもらう言葉（基本設計書 4章） */
export const DELETE_WORD = '削除'

/** 入力が「削除」と一致したら押せる（前後の空白は無視する） */
export const canDeleteAccount = (input: string): boolean => input.trim() === DELETE_WORD

/** ログイン方法の表示。Supabaseのprovider名を画面の言葉にする */
export const loginMethodLabel = (providers: readonly string[] | undefined): string => {
  const labels = (providers ?? []).map((p) => (p === 'google' ? 'Google' : p === 'email' ? 'メールアドレスとパスワード' : p))
  return labels.length > 0 ? [...new Set(labels)].join('・') : '不明'
}

/**
 * 白紙のガイド（空のノードの問いかけ）を出すか（2026-12-08）。
 * Supabaseのログイン情報のメモ欄（user_metadata）に show_guide として持つので、スマホとPCで同じ設定になる。
 * まだ決めていない人は「出す」
 */
export const showGuideOf = (metadata: Readonly<Record<string, unknown>> | null | undefined): boolean =>
  metadata?.show_guide !== false
