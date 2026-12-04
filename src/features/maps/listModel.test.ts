import { describe, expect, it } from 'vitest'
import {
  arrangeList,
  createErrorMessage,
  displayTitle,
  formatListDate,
  parseListParams,
  withListParams,
  type MapListItem,
} from './listModel'

const item = (id: string, over: Partial<MapListItem> = {}): MapListItem => ({
  id,
  type: 'radial',
  rootContent: id,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  tags: [],
  ...over,
})

describe('parseListParams', () => {
  it('何もなければ更新日順・型はすべて', () => {
    expect(parseListParams(new URLSearchParams())).toEqual({ sort: 'updated', type: null })
  })
  it('正しい値は読み取る', () => {
    expect(parseListParams(new URLSearchParams('sort=title&type=why_tree'))).toEqual({
      sort: 'title',
      type: 'why_tree',
    })
  })
  it('知らない値は無視する', () => {
    expect(parseListParams(new URLSearchParams('sort=abc&type=xyz'))).toEqual({ sort: 'updated', type: null })
  })
})

describe('withListParams', () => {
  it('初期値はURLに出さない', () => {
    expect(withListParams(new URLSearchParams('sort=title&type=radial'), { sort: 'updated', type: null }).toString()).toBe('')
  })
  it('ほかの条件（tag）は残す', () => {
    const sp = withListParams(new URLSearchParams('tag=abc'), { sort: 'created', type: 'three_split' })
    expect(sp.get('tag')).toBe('abc')
    expect(sp.get('sort')).toBe('created')
    expect(sp.get('type')).toBe('three_split')
  })
})

describe('displayTitle', () => {
  it('空なら無題のマップ', () => {
    expect(displayTitle('')).toBe('無題のマップ')
    expect(displayTitle('  \n ')).toBe('無題のマップ')
  })
  it('1行目だけを使う', () => {
    expect(displayTitle(' 仕事のモヤモヤ \n2行目')).toBe('仕事のモヤモヤ')
  })
})

describe('arrangeList', () => {
  const items = [
    item('b', { type: 'logic_tree', createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-12-03T00:00:00Z' }),
    item('a', { createdAt: '2026-12-02T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }),
    item('empty', { rootContent: '', updatedAt: '2026-12-05T00:00:00Z' }),
  ]

  it('更新日の新しい順', () => {
    expect(arrangeList(items, { sort: 'updated', type: null }).map((m) => m.id)).toEqual(['empty', 'b', 'a'])
  })
  it('作成日の新しい順', () => {
    expect(arrangeList(items, { sort: 'created', type: null }).map((m) => m.id)[0]).toBe('a')
  })
  it('真ん中の文字順。無題は最後', () => {
    expect(arrangeList(items, { sort: 'title', type: null }).map((m) => m.id)).toEqual(['a', 'b', 'empty'])
  })
  it('型で絞り込む', () => {
    expect(arrangeList(items, { sort: 'updated', type: 'logic_tree' }).map((m) => m.id)).toEqual(['b'])
  })
  it('元の配列は変えない', () => {
    arrangeList(items, { sort: 'title', type: null })
    expect(items.map((m) => m.id)).toEqual(['b', 'a', 'empty'])
  })
})

describe('formatListDate', () => {
  const now = new Date(2026, 11, 5)
  it('今年なら月/日', () => {
    expect(formatListDate(new Date(2026, 11, 3, 12).toISOString(), now)).toBe('12/3')
  })
  it('去年以前なら年もつける', () => {
    expect(formatListDate(new Date(2025, 0, 9, 12).toISOString(), now)).toBe('2025/1/9')
  })
})

describe('createErrorMessage', () => {
  it('作成ペースの上限', () => {
    expect(createErrorMessage('LIMIT_MAP_RATE')).toContain('1分ほど待って')
  })
  it('枚数の上限', () => {
    expect(createErrorMessage('LIMIT_MAPS')).toContain('10,000枚')
  })
  it('それ以外', () => {
    expect(createErrorMessage(undefined)).toContain('作れませんでした')
  })
})
