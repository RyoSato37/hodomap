import { describe, expect, it } from 'vitest'
import { computeLayout, RADIAL_GAP, TREE_GAP_X } from './layout'
import { reorderSibling } from './operations'
import { findSlot } from './reorder'
import { node, root } from './testNodes'
import { childrenMap } from './tree'

// 真ん中rの下に a・b・c（並び順どおり）、aの下に a1
const sample = () => [
  root('r'),
  node('a', 'r', { sortOrder: 0 }),
  node('b', 'r', { sortOrder: 1 }),
  node('c', 'r', { sortOrder: 2 }),
  node('a1', 'a'),
]
const order = (nodes: ReturnType<typeof sample>, parent: string) =>
  (childrenMap(nodes).get(parent) ?? []).map((n) => n.id)

describe('findSlot（ツリー）', () => {
  const nodes = sample()
  const pos = computeLayout('logic_tree', nodes)
  const at = (id: string, dy: number, dx = 0) => ({ x: pos.get(id)!.x + dx, y: pos.get(id)!.y + dy })

  it('aをcの下まで持っていくと、最後（2番目）に入る線が出る', () => {
    const slot = findSlot('logic_tree', nodes, pos, 'a', at('c', 40))!
    expect(slot.index).toBe(2)
    expect(slot.line.from.y).toBe(slot.line.to.y) // 横線
    expect(slot.line.from.y).toBeGreaterThan(pos.get('c')!.y)
  })
  it('cをaとbのあいだに持っていくと、1番目に入る', () => {
    const y = (pos.get('a')!.y + pos.get('b')!.y) / 2
    expect(findSlot('logic_tree', nodes, pos, 'c', { x: pos.get('a')!.x, y })!.index).toBe(1)
  })
  it('今と同じ場所なら線は出ない', () => {
    expect(findSlot('logic_tree', nodes, pos, 'b', at('b', 5))).toBeNull()
  })
  it('兄弟の列から横に離れたら線は出ない（自由に移動）', () => {
    expect(findSlot('logic_tree', nodes, pos, 'a', at('c', 40, TREE_GAP_X))).toBeNull()
  })
  it('兄弟の並びから縦に大きく離れたら線は出ない', () => {
    expect(findSlot('logic_tree', nodes, pos, 'a', at('c', 500))).toBeNull()
  })
  it('兄弟がいない・真ん中なら線は出ない', () => {
    expect(findSlot('logic_tree', nodes, pos, 'a1', at('a1', 80))).toBeNull()
    expect(findSlot('logic_tree', nodes, pos, 'r', at('a', 0))).toBeNull()
  })
})

describe('findSlot（放射型）', () => {
  const nodes = sample()
  const pos = computeLayout('radial', nodes)
  // 真ん中から見て、真上から時計回りに測った角度の点
  const onCircle = (deg: number, r = RADIAL_GAP) => {
    const a = (deg * Math.PI) / 180 - Math.PI / 2
    return { x: r * Math.cos(a), y: r * Math.sin(a) }
  }

  it('同じ円の上で、兄弟のあいだの角度に入る', () => {
    // a・b・cは真上から時計回りに並ぶ。aをbとcのあいだに持っていくと1番目
    const angle = (id: string) => ((Math.atan2(pos.get(id)!.y, pos.get(id)!.x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI)) * (180 / Math.PI)
    const mid = (angle('b') + angle('c')) / 2
    expect(findSlot('radial', nodes, pos, 'a', onCircle(mid))!.index).toBe(1)
  })
  it('円から内側・外側に離れたら線は出ない', () => {
    expect(findSlot('radial', nodes, pos, 'a', onCircle(200, RADIAL_GAP * 2))).toBeNull()
    expect(findSlot('radial', nodes, pos, 'a', onCircle(200, RADIAL_GAP * 0.3))).toBeNull()
  })
})

describe('reorderSibling', () => {
  it('aを最後に入れる。並び順を0,1,2に振り直す', () => {
    const r = reorderSibling(sample(), 'a', 2)!
    expect(order(r.nodes, 'r')).toEqual(['b', 'c', 'a'])
    expect(r.changed.map((n) => [n.id, n.sortOrder])).toEqual([
      ['a', 2],
      ['b', 0],
      ['c', 1],
    ])
  })
  it('cを先頭に入れる', () => {
    expect(order(reorderSibling(sample(), 'c', 0)!.nodes, 'r')).toEqual(['c', 'a', 'b'])
  })
  it('順番が変わらなければnull', () => {
    expect(reorderSibling(sample(), 'b', 1)).toBeNull()
  })
  it('動かした枝の手で動かした位置を消して、自動配置に吸い付かせる。ほかの兄弟の位置はそのまま', () => {
    const nodes = sample().map((n) =>
      n.id === 'a' || n.id === 'a1' || n.id === 'b' ? { ...n, x: 100, y: 100 } : n,
    )
    const r = reorderSibling(nodes, 'a', 2)!
    const byId = new Map(r.nodes.map((n) => [n.id, n]))
    expect(byId.get('a')).toMatchObject({ x: null, y: null })
    expect(byId.get('a1')).toMatchObject({ x: null, y: null })
    expect(byId.get('b')).toMatchObject({ x: 100, y: 100 })
  })
  it('範囲外の番号は端に入れる', () => {
    expect(order(reorderSibling(sample(), 'a', 99)!.nodes, 'r')).toEqual(['b', 'c', 'a'])
  })
  it('真ん中・ないノードはnull', () => {
    expect(reorderSibling(sample(), 'r', 0)).toBeNull()
    expect(reorderSibling(sample(), 'nope', 0)).toBeNull()
  })
})
