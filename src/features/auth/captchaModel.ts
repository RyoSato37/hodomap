// ロボットよけ（Cloudflare Turnstile）の、画面に依存しない処理（2026-12-08）
// 登録・ログイン・パスワード再設定のメールで、ロボットによる大量の偽登録やメールの連打を防ぐ。
// 鍵（サイトキー）が .env.local にないときは、ロボットよけを使わず今までどおり動く

/** 公開してよい「サイトキー」。秘密の鍵（シークレットキー）はSupabaseの管理画面にだけ入れる */
export const captchaSiteKey = (env: Record<string, unknown> = import.meta.env): string | null => {
  const key = env.VITE_TURNSTILE_SITE_KEY
  return typeof key === 'string' && key.trim() !== '' ? key.trim() : null
}

/**
 * 送る前の点検。ロボットよけを使っていて、まだ確認が終わっていなければ、画面に出す文を返す。
 * 見えない確認なので、ふつうは画面を開いて数秒で終わっている
 */
export const captchaProblem = (enabled: boolean, token: string | null): string | null =>
  enabled && !token ? '確認をしています。数秒待ってから、もう一度押してください' : null
