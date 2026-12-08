import { describe, expect, it } from 'vitest'
import { canDeleteAccount, loginMethodLabel, showGuideOf } from './settingsModel'

describe('canDeleteAccount', () => {
  it('「削除」と入れたときだけ押せる', () => {
    expect(canDeleteAccount('削除')).toBe(true)
    expect(canDeleteAccount(' 削除 ')).toBe(true)
    expect(canDeleteAccount('')).toBe(false)
    expect(canDeleteAccount('さくじょ')).toBe(false)
    expect(canDeleteAccount('削除する')).toBe(false)
  })
})

describe('loginMethodLabel', () => {
  it('providerを画面の言葉にする', () => {
    expect(loginMethodLabel(['email'])).toBe('メールアドレスとパスワード')
    expect(loginMethodLabel(['google', 'email'])).toBe('Google・メールアドレスとパスワード')
  })
  it('分からなければ「不明」', () => {
    expect(loginMethodLabel(undefined)).toBe('不明')
    expect(loginMethodLabel([])).toBe('不明')
  })
})

describe('showGuideOf', () => {
  it('まだ決めていない人は出す', () => {
    expect(showGuideOf(undefined)).toBe(true)
    expect(showGuideOf({})).toBe(true)
  })
  it('オフにした人だけ出さない', () => {
    expect(showGuideOf({ show_guide: false })).toBe(false)
    expect(showGuideOf({ show_guide: true })).toBe(true)
  })
})
