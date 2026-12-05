import { describe, expect, it } from 'vitest'
import { applySnapshot, entryFrom, History, HISTORY_LIMIT, mergeEntries } from './history'
import { addChild, addSiblingBelow, moveBranch, removeBranch, setContent } from './operations'
import { node, root } from './testNodes'
import type { EditorNode } from './model'

const sample = (): EditorNode[] => [
  root('r'),
  node('a', 'r', { sortOrder: 0 }),
  node('b', 'r', { sortOrder: 1 }),
  node('a1', 'a'),
  node('a1x', 'a1'),
]
const ids = (nodes: EditorNode[]) => nodes.map((n) => n.id).sort()
const byId = (nodes: EditorNode[], id: string) => nodes.find((n) => n.id === id)

/** 操作 → 元に戻す → やり直す を通して、元の状態・操作後の状態に戻るかを確かめる */
const roundTrip = (start: EditorNode[], op: (n: EditorNode[]) => ReturnType<typeof setContent>) => {
  const r = op(start)!
  const entry = entryFrom(start, r)!
  const undone = applySnapshot(r.nodes, entry.before)
  const redone = applySnapshot(undone.nodes, entry.after)
  return { after: r.nodes, undone, redone }
}

describe('元に戻す・やり直す', () => {
  it('文字の書き換え', () => {
    const { undone, redone } = roundTrip(sample(), (n) => setContent(n, 'a', '新しい文字'))
    expect(byId(undone.nodes, 'a')!.content).toBe('a')
    expect(byId(redone.nodes, 'a')!.content).toBe('新しい文字')
  })

  it('枝ごと削除 → 戻すと同じidで作り直す', () => {
    const start = sample()
    const { undone, redone } = roundTrip(start, (n) => removeBranch(n, 'a'))
    expect(ids(undone.nodes)).toEqual(ids(start))
    expect(undone.changed.map((n) => n.id).sort()).toEqual(['a', 'a1', 'a1x']) // 保存し直す
    expect(ids(redone.nodes)).toEqual(['b', 'r'])
    expect(redone.removedIds.sort()).toEqual(['a', 'a1', 'a1x'])
  })

  it('追加 → 戻すと消える。並び順をずらした兄弟も元に戻る', () => {
    const start = sample()
    const { undone } = roundTrip(start, (n) => addSiblingBelow(n, 'a', 'new'))
    expect(ids(undone.nodes)).toEqual(ids(start))
    expect(undone.removedIds).toEqual(['new'])
    expect(byId(undone.nodes, 'b')!.sortOrder).toBe(1)
  })

  it('ドラッグ', () => {
    const { undone, redone } = roundTrip(sample(), (n) => moveBranch(n, 'a', { x: 0, y: 0 }, { x: 50, y: 60 }))
    expect(byId(undone.nodes, 'a')).toMatchObject({ x: null, y: null })
    expect(byId(redone.nodes, 'a')).toMatchObject({ x: 50, y: 60 })
  })

  it('「足す」と「文字を入れる」をまとめると、1回で戻せる', () => {
    const start = sample()
    const added = addChild(start, 'b', 'new')!
    const typed = setContent(added.nodes, 'new', '残業')!
    const entry = mergeEntries(entryFrom(start, added)!, entryFrom(added.nodes, typed)!)
    expect(entry.before.get('new')).toBeNull() // 戻すと、なかったことになる
    expect(entry.after.get('new')!.content).toBe('残業') // やり直すと、文字入りで戻る
    expect(ids(applySnapshot(typed.nodes, entry.before).nodes)).toEqual(ids(start))
  })
})

describe('History', () => {
  const e = (id: string) => ({ before: new Map([[id, null]]), after: new Map([[id, null]]) })

  it('戻した分はやり直せる。新しい操作をしたらやり直しは消える', () => {
    const h = new History()
    h.push(e('1'))
    h.push(e('2'))
    expect(h.takeUndo()!.before.has('2')).toBe(true)
    expect(h.canRedo).toBe(true)
    expect(h.takeRedo()!.before.has('2')).toBe(true)
    h.takeUndo()
    h.push(e('3'))
    expect(h.canRedo).toBe(false)
  })

  it(`記録は${HISTORY_LIMIT}件まで`, () => {
    const h = new History()
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) h.push(e(String(i)))
    let count = 0
    while (h.takeUndo()) count++
    expect(count).toBe(HISTORY_LIMIT)
  })

  it('何もなければnull', () => {
    const h = new History()
    expect(h.takeUndo()).toBeNull()
    expect(h.takeRedo()).toBeNull()
    expect(h.canUndo).toBe(false)
  })
})
