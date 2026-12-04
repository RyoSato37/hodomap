import { describe, expect, it } from 'vitest'
import { addChild, addSiblingBelow, MAX_CONTENT, removeBranch, setContent } from './operations'
import { node, root } from './testNodes'
import { childrenMap } from './tree'

const sample = () => [
  root('r'),
  node('a', 'r', { sortOrder: 0 }),
  node('b', 'r', { sortOrder: 1 }),
  node('c', 'r', { sortOrder: 2 }),
  node('a1', 'a'),
  node('a1x', 'a1'),
  node('f', null, { x: 10, y: 20 }),
]
const order = (nodes: ReturnType<typeof sample>, parent: string) =>
  (childrenMap(nodes).get(parent) ?? []).map((n) => n.id)

describe('addChild', () => {
  it('子の一番最後に空のノードを足す', () => {
    const r = addChild(sample(), 'r', 'new')!
    expect(order(r.nodes, 'r')).toEqual(['a', 'b', 'c', 'new'])
    expect(r.changed).toHaveLength(1)
    expect(r.changed[0]).toMatchObject({ id: 'new', parentId: 'r', content: '', isRoot: false, mapId: 'm1' })
  })
  it('子がいなければ並び順0', () => {
    expect(addChild(sample(), 'b', 'new')!.changed[0].sortOrder).toBe(0)
  })
  it('親がいなければ何もしない', () => {
    expect(addChild(sample(), 'nope', 'new')).toBeNull()
  })
})

describe('addSiblingBelow', () => {
  it('すぐ下に入れて、後ろの兄弟をずらす', () => {
    const r = addSiblingBelow(sample(), 'a', 'new')!
    expect(order(r.nodes, 'r')).toEqual(['a', 'new', 'b', 'c'])
    // 保存が必要なのは、新しいノードと並び順が変わった兄弟だけ（aは変わらない）
    expect(r.changed.map((n) => n.id).sort()).toEqual(['b', 'c', 'new'])
  })
  it('一番下に足すときは、ほかの兄弟を変えない', () => {
    const r = addSiblingBelow(sample(), 'c', 'new')!
    expect(order(r.nodes, 'r')).toEqual(['a', 'b', 'c', 'new'])
    expect(r.changed.map((n) => n.id)).toEqual(['new'])
  })
  it('真ん中と浮いたノードは、兄弟の代わりに子を足す', () => {
    expect(addSiblingBelow(sample(), 'r', 'new')!.changed[0].parentId).toBe('r')
    expect(addSiblingBelow(sample(), 'f', 'new')!.changed[0].parentId).toBe('f')
  })
})

describe('removeBranch', () => {
  it('枝ごと消す', () => {
    const r = removeBranch(sample(), 'a')!
    expect(r.removedIds.sort()).toEqual(['a', 'a1', 'a1x'])
    expect(r.nodes.map((n) => n.id)).toEqual(['r', 'b', 'c', 'f'])
  })
  it('消したあとは上の兄弟、いなければ親を選ぶ', () => {
    expect(removeBranch(sample(), 'b')!.nextSelectedId).toBe('a')
    expect(removeBranch(sample(), 'a')!.nextSelectedId).toBe('r')
    expect(removeBranch(sample(), 'f')!.nextSelectedId).toBeNull()
  })
  it('真ん中は消せない', () => {
    expect(removeBranch(sample(), 'r')).toBeNull()
  })
})

describe('setContent', () => {
  it('文字を書き換える（前後の空白は落とす）', () => {
    const r = setContent(sample(), 'a', '  残業が多い \n')!
    expect(r.changed[0].content).toBe('残業が多い')
  })
  it('変わらなければ何もしない', () => {
    expect(setContent(sample(), 'a', 'a')).toBeNull()
  })
  it('上限で切る', () => {
    expect([...setContent(sample(), 'a', 'あ'.repeat(MAX_CONTENT + 5))!.changed[0].content]).toHaveLength(MAX_CONTENT)
  })
})
