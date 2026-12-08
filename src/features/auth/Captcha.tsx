// ロボットよけ（Cloudflare Turnstile）の部品（2026-12-08）
// 「見えない確認」：ふつうは何も出ず、怪しいときだけチェックボックスが出る（appearance: interaction-only）
// 確認が終わると onToken に合言葉（トークン）を渡す。合言葉は1回しか使えないので、送ったあとは resetKey を変えて取り直す
import { useEffect, useRef } from 'react'

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string
  remove: (id: string) => void
}
declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let loading: Promise<TurnstileApi> | null = null

/** Turnstileの読み込みは1回だけ（画面を行き来しても読み直さない） */
const loadTurnstile = (): Promise<TurnstileApi> => {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = SCRIPT_URL
    s.async = true
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')))
    s.onerror = () => {
      loading = null // 通信が切れていたときは、次に開いたときにもう一度読む
      reject(new Error('turnstile load failed'))
    }
    document.head.appendChild(s)
  })
  return loading
}

type Props = {
  siteKey: string
  onToken: (token: string | null) => void
  /** 数字を変えると、確認をやり直す（送ったあと・失敗したあと） */
  resetKey: number
}

export const Captcha = ({ siteKey, onToken, resetKey }: Props) => {
  const box = useRef<HTMLDivElement>(null)
  // 最新の onToken を覚えておく（部品を作り直さずに済むように）
  const tokenRef = useRef(onToken)
  useEffect(() => {
    tokenRef.current = onToken
  })

  useEffect(() => {
    let id: string | null = null
    let alive = true
    tokenRef.current(null)
    loadTurnstile()
      .then((api) => {
        if (!alive || !box.current) return
        id = api.render(box.current, {
          sitekey: siteKey,
          appearance: 'interaction-only',
          language: 'ja',
          callback: (token: string) => tokenRef.current(token),
          'expired-callback': () => tokenRef.current(null),
          'error-callback': () => tokenRef.current(null),
        })
      })
      .catch(() => {
        // 読み込めなくても画面は止めない。送るときに「確認をしています」と出る
      })
    return () => {
      alive = false
      if (id && window.turnstile) window.turnstile.remove(id)
    }
  }, [siteKey, resetKey])

  return <div ref={box} />
}
