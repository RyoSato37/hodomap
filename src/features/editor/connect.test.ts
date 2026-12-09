import { describe, expect, it } from 'vitest'
import { addFloating, detachBranch, reconnectBranch } from './operations'
import { node, root } from './testNodes'
import { childrenMap } from './tree'

const sample = () => [
  root('r'),
  node('a', 'r', { sortOrder: 0 }),
  node('b', 'r', { sortOrder: 1 }),
  node('a1', 'a', { x: 300, y: 40 }),
  node('a1x', 'a1'),
  node('f', null, { x: 10, y: 20 }),
]
const kids = (nodes: ReturnType<typeof sample>, parent: string | null) =>
  (childrenMap(nodes).get(parent) ?? []).map((n) => n.id)

describe('detachBranch（線を切る）', () => {
  it('親から外れて浮いたノードになり、今の位置が入る。下の枝はついてくる', () => {
    const r = detachBranch(sample(), 'a1', { x: 312.4, y: 55.6 })!
    const a1 = r.nodes.find((n) => n.id === 'a1')!
    expect(a1).toMatchObject({ parentId: null, x: 312, y: 56 })
    expect(kids(r.nodes, 'a')).toEqual([])
    expect(kids(r.nodes, 'a1')).toEqual(['a1x'])
    expect(r.changed.map((n) => n.id)).toEqual(['a1'])
  })
  it('真ん中と、もともと浮いているノードは切れない', () => {
    expect(detachBranch(sample(), 'r', { x: 0, y: 0 })).toBeNull()
    expect(detachBranch(sample(), 'f', { x: 0, y: 0 })).toBeNull()
    expect(detachBranch(sample(), 'nope', { x: 0, y: 0 })).toBeNull()
  })
})

describe('reconnectBranch（つなぎ直す）', () => {
  it('新しい親の子の一番最後に入り、枝の手で動かした位置は消える', () => {
    const r = reconnectBranch(sample(), 'a1', 'b')!
    expect(kids(r.nodes, 'b')).toEqual(['a1'])
    expect(kids(r.nodes, 'a')).toEqual([])
    expect(r.nodes.find((n) => n.id === 'a1')).toMatchObject({ parentId: 'b', x: null, y: null })
    expect(kids(r.nodes, 'a1')).toEqual(['a1x'])
  })
  it('浮いたノードをつなげられる', () => {
    const r = reconnectBranch(sample(), 'f', 'r')!
    expect(kids(r.nodes, 'r')).toEqual(['a', 'b', 'f'])
    expect(r.nodes.find((n) => n.id === 'f')).toMatchObject({ x: null, y: null, sortOrder: 2 })
  })
  it('自分自身・自分の子孫・真ん中はつなげない（循環を作らない）', () => {
    expect(reconnectBranch(sample(), 'a', 'a')).toBeNull()
    expect(reconnectBranch(sample(), 'a', 'a1x')).toBeNull()
    expect(reconnectBranch(sample(), 'r', 'b')).toBeNull()
  })
  it('今と同じ親なら何もしない', () => {
    expect(reconnectBranch(sample(), 'a1', 'a')).toBeNull()
  })
})

describe('addFloating（浮いたノードを作る）', () => {
  it('親なし・空・指定の位置で足す', () => {
    const r = addFloating(sample(), 'new', { x: 99.6, y: -10.2 })!
    expect(r.changed[0]).toMatchObject({ id: 'new', parentId: null, isRoot: false, content: '', x: 100, y: -10, mapId: 'm1' })
    expect(r.nodes).toHaveLength(7)
  })
})
