import { describe, expect, it } from 'vitest'
import { computeLayout, estimateHeight, estimateWidth, TREE_GAP_X, TREE_GAP_Y, type Point } from './layout'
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

describe('手で動かしたノードとの重なり', () => {
  const overlap = (p: Point, q: Point, a: string, b: string) =>
    Math.abs(p.x - q.x) * 2 < estimateWidth(a) + estimateWidth(b) && Math.abs(p.y - q.y) * 2 < estimateHeight(a) + estimateHeight(b)

  it('ツリー：自動で置く場所に手で動かしたノードがあれば、新しいノードは下へよける', () => {
    const before = computeLayout('logic_tree', [root('r'), node('a', 'r'), node('b', 'r', { sortOrder: 1 })])
    const spot = before.get('b')! // bが自動で置かれる場所
    // aを、bが来る場所に手で動かしておく
    const nodes = [root('r'), node('a', 'r', { x: spot.x, y: spot.y }), node('b', 'r', { sortOrder: 1 }), node('b1', 'b')]
    const pos = computeLayout('logic_tree', nodes)
    expect(pos.get('a')).toEqual(spot) // 手で動かしたノードはそのまま
    expect(overlap(pos.get('a')!, pos.get('b')!, 'a', 'b')).toBe(false)
    expect(pos.get('b')!.y).toBeGreaterThan(spot.y) // 下へよける
    expect(pos.get('b1')!.y).toBeCloseTo(pos.get('b')!.y) // 子も一緒にずれる
  })

  it('放射型：重なったら外側へよける', () => {
    const before = computeLayout('radial', [root('r'), node('a', 'r'), node('b', 'r', { sortOrder: 1 })])
    const spot = before.get('b')!
    const pos = computeLayout('radial', [root('r'), node('a', 'r', { x: spot.x, y: spot.y }), node('b', 'r', { sortOrder: 1 })])
    expect(overlap(pos.get('a')!, pos.get('b')!, 'a', 'b')).toBe(false)
    expect(Math.hypot(pos.get('b')!.x, pos.get('b')!.y)).toBeGreaterThan(Math.hypot(spot.x, spot.y))
  })

  it('重なっていなければ、自動配置の位置は変わらない', () => {
    const nodes = [root('r'), node('a', 'r'), node('b', 'r', { sortOrder: 1 }), node('c', 'r', { sortOrder: 2 })]
    const plain = computeLayout('logic_tree', nodes)
    const withFar = computeLayout('logic_tree', [...nodes, node('f', null, { x: 5000, y: 5000 })])
    for (const id of ['r', 'a', 'b', 'c']) expect(withFar.get(id)).toEqual(plain.get(id))
  })
})

describe('estimateWidth', () => {
  it('短い文字は細く、長い文字は180pxまで', () => {
    expect(estimateWidth('1')).toBeLessThan(estimateWidth('あいうえお'))
    expect(estimateWidth('あ'.repeat(100))).toBe(180)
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
