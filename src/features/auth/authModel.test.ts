import { describe, expect, it } from 'vitest'
import { authErrorMessage, checkNewPassword, looksLikeEmail } from './authModel'

const EMAIL = 'hodo.user@example.com'

describe('checkNewPassword', () => {
  it('問題のないパスワードはnull', () => {
    expect(checkNewPassword('kumo-to-sora-7', EMAIL)).toBeNull()
    expect(checkNewPassword('kumo-to-sora-7', EMAIL, 'kumo-to-sora-7')).toBeNull()
  })
  it('空・短い・長すぎるは断る', () => {
    expect(checkNewPassword('', EMAIL)).toMatch('入れて')
    expect(checkNewPassword('abc1234', EMAIL)).toMatch('8文字以上')
    expect(checkNewPassword('a'.repeat(72) + 'b', EMAIL)).toMatch('長すぎ')
  })
  it('72文字ちょうどは通す（日本語は1文字3バイトで数える）', () => {
    expect(checkNewPassword('ab'.repeat(36), EMAIL)).toBeNull()
    expect(checkNewPassword('ほどまっぷ'.repeat(5), EMAIL)).toMatch('長すぎ') // 25文字＝75バイト
  })
  it('よくあるパスワードと同じ文字の繰り返しは断る（大文字小文字は区別しない）', () => {
    expect(checkNewPassword('Password123', EMAIL)).toMatch('推測')
    expect(checkNewPassword('12345678', EMAIL)).toMatch('推測')
    expect(checkNewPassword('zzzzzzzzz', EMAIL)).toMatch('推測')
  })
  it('メールアドレスの@より前を含むものは断る', () => {
    expect(checkNewPassword('Hodo.User2026', EMAIL)).toMatch('メールアドレス')
    // @より前が短い（3文字以下）ときは、たまたま含むだけなので見ない
    expect(checkNewPassword('kumo-abc-sora', 'abc@example.com')).toBeNull()
  })
  it('確認用が違えば断る', () => {
    expect(checkNewPassword('kumo-to-sora-7', EMAIL, 'kumo-to-sora-8')).toMatch('一致しません')
  })
})

describe('looksLikeEmail', () => {
  it('ふつうのアドレスは通す', () => {
    expect(looksLikeEmail('a@b.jp')).toBe(true)
    expect(looksLikeEmail(' hodo@example.com ')).toBe(true)
  })
  it('明らかな打ち間違いは断る', () => {
    expect(looksLikeEmail('hodo@example')).toBe(false)
    expect(looksLikeEmail('hodo.example.com')).toBe(false)
    expect(looksLikeEmail('ho do@example.com')).toBe(false)
  })
})

describe('authErrorMessage', () => {
  it('知っている種類は日本語にする', () => {
    expect(authErrorMessage('invalid_credentials', 'x')).toBe('メールアドレスかパスワードが違います')
    expect(authErrorMessage('email_not_confirmed', 'x')).toMatch('確認')
  })
  it('知らない種類やcodeなしは fallback', () => {
    expect(authErrorMessage('something_new', 'うまくいきませんでした')).toBe('うまくいきませんでした')
    expect(authErrorMessage(undefined, 'うまくいきませんでした')).toBe('うまくいきませんでした')
  })
})
