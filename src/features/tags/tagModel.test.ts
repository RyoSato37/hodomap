import { describe, expect, it } from 'vitest'
import { MAX_TAG_NAME, normalizeTagName, renameErrorMessage, sortTags, suggestTags, tagErrorMessage } from './tagModel'

describe('normalizeTagName', () => {
  it('前後の空白を落とし、続いた空白は1つにする', () => {
    expect(normalizeTagName('  仕事　 の  話 ')).toBe('仕事 の 話')
  })
  it('空・空白だけならnull', () => {
    expect(normalizeTagName('')).toBeNull()
    expect(normalizeTagName(' 　\n')).toBeNull()
  })
  it('上限の文字数で切る（絵文字も1文字）', () => {
    expect([...normalizeTagName('😀'.repeat(40))!]).toHaveLength(MAX_TAG_NAME)
  })
})

describe('suggestTags', () => {
  const all = [
    { id: '1', name: '仕事' },
    { id: '2', name: '家族' },
    { id: '3', name: '仕事術' },
    { id: '4', name: 'Java' },
  ]
  it('入力を含むタグを、あいうえお順で出す', () => {
    expect(suggestTags(all, new Set(), '仕事').map((t) => t.name)).toEqual(['仕事', '仕事術'])
  })
  it('付けているタグは出さない', () => {
    expect(suggestTags(all, new Set(['1']), '仕事').map((t) => t.name)).toEqual(['仕事術'])
  })
  it('英字は大文字小文字を区別しない', () => {
    expect(suggestTags(all, new Set(), 'java').map((t) => t.name)).toEqual(['Java'])
  })
  it('空の入力なら、付けていないタグを全部（上限まで）', () => {
    expect(suggestTags(all, new Set(['2']), '', 2)).toHaveLength(2)
  })
})

describe('sortTags', () => {
  it('あいうえお順', () => {
    expect(sortTags([{ name: 'わ' }, { name: 'あ' }, { name: 'か' }]).map((t) => t.name)).toEqual(['あ', 'か', 'わ'])
  })
})

describe('tagErrorMessage', () => {
  it('上限のエラーは上限の言葉', () => {
    expect(tagErrorMessage({ message: 'LIMIT_MAP_TAGS' })).toContain('20個まで')
    expect(tagErrorMessage({ message: 'LIMIT_TAGS' })).toContain('200個まで')
  })
  it('それ以外は通信の言葉', () => {
    expect(tagErrorMessage(new Error('x'))).toContain('通信')
  })
})

describe('renameErrorMessage', () => {
  it('同じ名前があるとき', () => {
    expect(renameErrorMessage({ code: '23505' })).toContain('同じ名前')
  })
  it('それ以外は通信の言葉', () => {
    expect(renameErrorMessage(new Error('x'))).toContain('通信')
  })
})
