import { describe, expect, it } from 'vitest'
import { computeLayout, estimateHeight, TREE_GAP_X, TREE_GAP_Y } from './layout'
import { node, root } from './testNodes'

describe('computeLayout', () => {
  it('ロジックツリーは左から右へ。子は親より右、兄弟は縦に並ぶ', () => {
    const pos = computeLayout('logic_tree', [
      root('r'),
      node('a', 'r', { sortOrder: 0 }),
      node('b', 'r', { sortOrder: 1 }),
    ])
    expect(pos.get('r')).toEqual({ x: 0, y: 0 })
    expect(pos.get('a')!.x).toBe(TREE_GAP_X)
    expect(pos.get('b')!.x).toBe(TREE_GAP_X)
    expect(pos.get('a')!.y).toBeLessThan(pos.get('b')!.y) // sortOrder順に上から
  })

  it('放射型は真ん中から同じ距離に広がる', () => {
    const pos = computeLayout('radial', [root('r'), node('a', 'r'), node('b', 'r', { sortOrder: 1 }), node('c', 'r', { sortOrder: 2 })])
    const dist = (id: string) => Math.hypot(pos.get(id)!.x, pos.get(id)!.y)
    expect(dist('a')).toBeCloseTo(dist('b'))
    expect(dist('b')).toBeCloseTo(dist('c'))
    expect(dist('a')).toBeGreaterThan(0)
  })

  it('手で動かしたノードは位置を守り、その下の枝も一緒にずれる', () => {
    const base = computeLayout('logic_tree', [root('r'), node('a', 'r'), node('a1', 'a')])
    const moved = computeLayout('logic_tree', [root('r'), node('a', 'r', { x: 1000, y: 500 }), node('a1', 'a')])
    expect(moved.get('a')).toEqual({ x: 1000, y: 500 })
    const dx = 1000 - base.get('a')!.x
    const dy = 500 - base.get('a')!.y
    expect(moved.get('a1')).toEqual({ x: base.get('a1')!.x + dx, y: base.get('a1')!.y + dy })
  })

  it('浮いたノードは自分の位置を起点に、その枝を並べる', () => {
    const pos = computeLayout('logic_tree', [root('r'), node('f', null, { x: 50, y: -300 }), node('f1', 'f')])
    expect(pos.get('f')).toEqual({ x: 50, y: -300 })
    expect(pos.get('f1')).toEqual({ x: 50 + TREE_GAP_X, y: -300 })
  })

  it('すべてのノードに位置がつく（循環していても）', () => {
    const nodes = [root('r'), node('a', 'r'), node('x', 'y'), node('y', 'x')]
    const pos = computeLayout('radial', nodes)
    for (const n of nodes) expect(pos.has(n.id)).toBe(true)
  })

  it('長い文字のノードの下は、重ならないように間隔を広げる', () => {
    const long = 'あ'.repeat(40) // 4行くらいに折り返す
    const pos = computeLayout('logic_tree', [
      root('r'),
      node('a', 'r', { sortOrder: 0, content: long }),
      node('b', 'r', { sortOrder: 1, content: '短い' }),
    ])
    const gap = pos.get('b')!.y - pos.get('a')!.y
    expect(gap).toBeGreaterThanOrEqual((estimateHeight(long) + estimateHeight('短い')) / 2)
    expect(gap).toBeGreaterThan(TREE_GAP_Y)
  })
})

describe('estimateHeight', () => {
  it('1行なら1行分、長いほど高くなる', () => {
    expect(estimateHeight('短い')).toBe(estimateHeight(''))
    expect(estimateHeight('あ'.repeat(25))).toBeGreaterThan(estimateHeight('短い'))
  })
  it('改行も行として数える', () => {
    expect(estimateHeight('a\nb\nc')).toBeGreaterThan(estimateHeight('abc'))
  })
})
