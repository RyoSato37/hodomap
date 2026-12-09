import { describe, expect, it } from 'vitest'
import { PRIVACY, TERMS } from './legalText'

describe('利用規約・プライバシーポリシーの本文', () => {
  for (const doc of [TERMS, PRIVACY]) {
    it(`${doc.title}：どの項目にも見出しと中身がある`, () => {
      expect(doc.sections.length).toBeGreaterThan(0)
      for (const s of doc.sections) {
        expect(s.heading.trim()).not.toBe('')
        const body = [...(s.paragraphs ?? []), ...(s.items ?? [])]
        expect(body.length).toBeGreaterThan(0)
        for (const line of body) expect(line.trim()).not.toBe('')
      }
    })
  }
  it('「無制限」「誰にも見られない」と言い切らない（設計書の方針）', () => {
    const all = JSON.stringify([TERMS, PRIVACY])
    expect(all).not.toContain('無制限')
    expect(all).not.toContain('誰にも見られない')
  })
})
