import { describe, expect, it } from 'vitest'
import {
  arrangeList,
  countByTag,
  renameTagInList,
  createErrorMessage,
  displayTitle,
  formatListDate,
  parseListParams,
  putBackMap,
  takeMap,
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
    expect(parseListParams(new URLSearchParams())).toEqual({ sort: 'updated', type: null, tag: null })
  })
  it('正しい値は読み取る', () => {
    expect(parseListParams(new URLSearchParams('sort=title&type=why_tree'))).toEqual({
      sort: 'title',
      type: 'why_tree',
      tag: null,
    })
  })
  it('タグの名前を読む。空ならnull', () => {
    expect(parseListParams(new URLSearchParams('tag=%E4%BB%95%E4%BA%8B')).tag).toBe('仕事')
    expect(parseListParams(new URLSearchParams('tag=')).tag).toBeNull()
  })
  it('知らない値は無視する', () => {
    expect(parseListParams(new URLSearchParams('sort=abc&type=xyz'))).toEqual({ sort: 'updated', type: null, tag: null })
  })
})

describe('withListParams', () => {
  it('初期値はURLに出さない', () => {
    expect(withListParams(new URLSearchParams('sort=title&type=radial'), { sort: 'updated', type: null, tag: null }).toString()).toBe('')
  })
  it('タグを外したらURLから消す', () => {
    expect(withListParams(new URLSearchParams('tag=abc'), { sort: 'updated', type: null, tag: null }).toString()).toBe('')
  })
  it('タグを入れる', () => {
    const sp = withListParams(new URLSearchParams('tag=abc'), { sort: 'created', type: 'three_split', tag: 'abc' })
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
    expect(arrangeList(items, { sort: 'updated', type: null, tag: null }).map((m) => m.id)).toEqual(['empty', 'b', 'a'])
  })
  it('作成日の新しい順', () => {
    expect(arrangeList(items, { sort: 'created', type: null, tag: null }).map((m) => m.id)[0]).toBe('a')
  })
  it('真ん中の文字順。無題は最後', () => {
    expect(arrangeList(items, { sort: 'title', type: null, tag: null }).map((m) => m.id)).toEqual(['a', 'b', 'empty'])
  })
  it('型で絞り込む', () => {
    expect(arrangeList(items, { sort: 'updated', type: 'logic_tree', tag: null }).map((m) => m.id)).toEqual(['b'])
  })
  it('元の配列は変えない', () => {
    arrangeList(items, { sort: 'title', type: null, tag: null })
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

describe('タグ（一覧）', () => {
  const item = (id: string, tags: string[]) => ({
    id,
    type: 'radial' as const,
    rootContent: id,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    tags,
  })
  const items = [item('a', ['仕事', '家族']), item('b', ['仕事']), item('c', [])]

  it('タグで絞り込む', () => {
    expect(arrangeList(items, { sort: 'title', type: null, tag: '仕事' }).map((m) => m.id)).toEqual(['a', 'b'])
    expect(arrangeList(items, { sort: 'title', type: null, tag: 'ない' })).toEqual([])
  })
  it('タグごとの枚数', () => {
    const c = countByTag(items)
    expect(c.get('仕事')).toBe(2)
    expect(c.get('家族')).toBe(1)
  })
  it('名前を変えたら一覧のタグも変わる。消したら外れる', () => {
    expect(renameTagInList(items, '仕事', 'しごと')[1].tags).toEqual(['しごと'])
    expect(renameTagInList(items, '仕事', null)[0].tags).toEqual(['家族'])
  })
})

describe('takeMap・putBackMap（ゴミ箱へ入れる・元に戻す）', () => {
  const items = [item('a'), item('b'), item('c')]
  it('指定した1枚を取り出し、残りを返す', () => {
    const { rest, taken } = takeMap(items, 'b')
    expect(taken?.id).toBe('b')
    expect(rest.map((m) => m.id)).toEqual(['a', 'c'])
  })
  it('見つからなければ何も取り出さない', () => {
    const { rest, taken } = takeMap(items, 'x')
    expect(taken).toBeNull()
    expect(rest.map((m) => m.id)).toEqual(['a', 'b', 'c'])
  })
  it('元の一覧は書き換えない', () => {
    takeMap(items, 'a')
    expect(items).toHaveLength(3)
  })
  it('戻すと一覧に入る', () => {
    const { rest, taken } = takeMap(items, 'b')
    expect(putBackMap(rest, taken!).map((m) => m.id).sort()).toEqual(['a', 'b', 'c'])
  })
  it('もう入っていれば二重にしない', () => {
    expect(putBackMap(items, item('a'))).toHaveLength(3)
  })
})
