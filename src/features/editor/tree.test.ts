import { describe, expect, it } from 'vitest'
import { canConnect, childrenMap, parentsFirst, sanitize, subtreeIds } from './tree'
import { node, root } from './testNodes'

const sample = [
  root(),
  node('a', 'root', { sortOrder: 1 }),
  node('b', 'root', { sortOrder: 0 }),
  node('a1', 'a'),
  node('a1x', 'a1'),
  node('float', null, { x: 10, y: 20 }),
]

describe('childrenMap', () => {
  it('子をsortOrder順に並べる', () => {
    expect(childrenMap(sample).get('root')!.map((n) => n.id)).toEqual(['b', 'a'])
  })
})

describe('subtreeIds', () => {
  it('自分と子孫すべてを返す', () => {
    expect(subtreeIds(sample, 'a').sort()).toEqual(['a', 'a1', 'a1x'])
  })
  it('循環していても止まる', () => {
    const loop = [node('x', 'y'), node('y', 'x')]
    expect(subtreeIds(loop, 'x').sort()).toEqual(['x', 'y'])
  })
})

describe('canConnect（接続のルール）', () => {
  it('ふつうのつなぎ替えはOK', () => {
    expect(canConnect(sample, 'a1', 'b')).toEqual({ ok: true })
  })
  it('浮いたノードを枝につなげる', () => {
    expect(canConnect(sample, 'float', 'a1x').ok).toBe(true)
  })
  it('自分自身にはつなげない', () => {
    expect(canConnect(sample, 'a', 'a').ok).toBe(false)
  })
  it('自分の子孫にはつなげない（循環禁止）', () => {
    expect(canConnect(sample, 'a', 'a1x').ok).toBe(false)
  })
  it('真ん中は誰の子にもならない', () => {
    expect(canConnect(sample, 'root', 'b').ok).toBe(false)
  })
  it('別のマップのノードにはつなげない', () => {
    const other = [...sample, node('o', null, { mapId: 'm2', x: 0, y: 0 })]
    expect(canConnect(other, 'b', 'o').ok).toBe(false)
  })
})

describe('sanitize（読み込み時の守り）', () => {
  it('ふつうのデータはそのまま', () => {
    expect(sanitize(sample)).toEqual(sample)
  })
  it('循環しているノードは浮いたノードにする', () => {
    const loop = [root(), node('x', 'y'), node('y', 'x'), node('z', 'x')]
    const fixed = sanitize(loop)
    const byId = new Map(fixed.map((n) => [n.id, n]))
    expect(byId.get('x')!.parentId).toBeNull()
    expect(byId.get('y')!.parentId).toBeNull()
    expect(byId.get('x')!.x).toBe(0)
    // 循環にぶら下がっているだけのノードはそのまま
    expect(byId.get('z')!.parentId).toBe('x')
  })
  it('親が見つからないノードは浮いたノードにする', () => {
    const fixed = sanitize([root(), node('lost', 'ghost', { x: 5, y: 6 })])
    expect(fixed[1]).toMatchObject({ parentId: null, x: 5, y: 6 })
  })
})

describe('parentsFirst（保存の順番）', () => {
  it('親が先、子が後になる', () => {
    const rows = [
      { id: 'c', parent: 'b' },
      { id: 'b', parent: 'a' },
      { id: 'a', parent: null },
      { id: 'other', parent: 'not-in-batch' },
    ]
    const order = parentsFirst(rows, (r) => r.parent).map((r) => r.id)
    expect(order.indexOf('a')).toBeLessThan(order.indexOf('b'))
    expect(order.indexOf('b')).toBeLessThan(order.indexOf('c'))
    expect(order).toHaveLength(4)
  })
})
