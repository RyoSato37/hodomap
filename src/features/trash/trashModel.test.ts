import { describe, expect, it } from 'vitest'
import { daysLeft, daysLeftLabel, sortTrash, TRASH_DAYS } from './trashModel'

const DAY = 24 * 60 * 60 * 1000
const now = new Date('2026-12-05T10:00:00Z')
const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString()

describe('daysLeft', () => {
  it('消した直後は30日', () => {
    expect(daysLeft(now.toISOString(), now)).toBe(TRASH_DAYS)
  })
  it('半日たっても、残りは切り上げで30日', () => {
    expect(daysLeft(ago(0.5), now)).toBe(30)
  })
  it('18日たつと残り12日', () => {
    expect(daysLeft(ago(18), now)).toBe(12)
  })
  it('30日を過ぎたら0（マイナスにはしない）', () => {
    expect(daysLeft(ago(31), now)).toBe(0)
  })
})

describe('daysLeftLabel', () => {
  it('残り日数を出す', () => {
    expect(daysLeftLabel(ago(18), now)).toBe('あと12日で完全に削除')
  })
  it('0日は「まもなく」', () => {
    expect(daysLeftLabel(ago(30), now)).toBe('まもなく完全に削除')
  })
})

describe('sortTrash', () => {
  it('新しく消したものが上', () => {
    const items = [
      { id: 'old', type: 'radial' as const, rootContent: '', deletedAt: ago(10) },
      { id: 'new', type: 'radial' as const, rootContent: '', deletedAt: ago(1) },
    ]
    expect(sortTrash(items).map((i) => i.id)).toEqual(['new', 'old'])
  })
})
