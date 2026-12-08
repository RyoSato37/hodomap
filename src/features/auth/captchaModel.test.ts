import { describe, expect, it } from 'vitest'
import { captchaProblem, captchaSiteKey } from './captchaModel'

describe('captchaSiteKey（ロボットよけの鍵）', () => {
  it('鍵がなければ使わない', () => {
    expect(captchaSiteKey({})).toBeNull()
    expect(captchaSiteKey({ VITE_TURNSTILE_SITE_KEY: '' })).toBeNull()
    expect(captchaSiteKey({ VITE_TURNSTILE_SITE_KEY: '   ' })).toBeNull()
  })
  it('鍵があれば前後の空白を落として使う', () => {
    expect(captchaSiteKey({ VITE_TURNSTILE_SITE_KEY: ' 1x00000000000000000000AA ' })).toBe('1x00000000000000000000AA')
  })
})

describe('captchaProblem（送る前の点検）', () => {
  it('ロボットよけを使っていなければ、いつでも送れる', () => {
    expect(captchaProblem(false, null)).toBeNull()
  })
  it('使っていて確認が終わっていれば送れる', () => {
    expect(captchaProblem(true, 'token')).toBeNull()
  })
  it('使っていて確認がまだなら、待つように伝える', () => {
    expect(captchaProblem(true, null)).toContain('数秒待って')
  })
})
