// 元に戻す・やり直す（詳細設計書 5章「元に戻す・やり直す」）
// 操作ごとに、変わったノードの「変わる前」と「変わった後」だけを記録する（差分方式）。
// 元に戻す＝「変わる前」を新しい変更として当てて保存する。やり直す＝その逆。
// ノードのidは画面側で作っているので、消した枝を戻しても同じidのまま作り直せる
import type { EditorNode } from './model'
import type { OpResult } from './operations'

/** id → そのときのノード（nullは「そのノードはなかった」） */
export type Snapshot = Map<string, EditorNode | null>

export type HistoryEntry = { before: Snapshot; after: Snapshot }

/** 記録しておく操作の数（それより古いものは捨てる） */
export const HISTORY_LIMIT = 100

/** 操作の前のノードと、操作の結果から、記録を作る */
export const entryFrom = (prev: readonly EditorNode[], r: OpResult): HistoryEntry | null => {
  const prevById = new Map(prev.map((n) => [n.id, n]))
  const before: Snapshot = new Map()
  const after: Snapshot = new Map()
  for (const n of r.changed) {
    before.set(n.id, prevById.get(n.id) ?? null)
    after.set(n.id, n)
  }
  for (const id of r.removedIds) {
    before.set(id, prevById.get(id) ?? null)
    after.set(id, null)
  }
  return before.size ? { before, after } : null
}

/** 2つの記録を1つにまとめる（足したノードに文字を入れ終えるまでを、1回の操作として扱うため） */
export const mergeEntries = (first: HistoryEntry, second: HistoryEntry): HistoryEntry => {
  const before: Snapshot = new Map(first.before)
  for (const [id, n] of second.before) if (!before.has(id)) before.set(id, n)
  const after: Snapshot = new Map(first.after)
  for (const [id, n] of second.after) after.set(id, n)
  return { before, after }
}

/** 記録の片側（beforeかafter）を今のノードに当てる。保存が必要なノードと消すidも返す */
export const applySnapshot = (nodes: readonly EditorNode[], snap: Snapshot): OpResult => {
  const changed: EditorNode[] = []
  const removedIds: string[] = []
  const next = nodes.filter((n) => {
    if (snap.has(n.id) && snap.get(n.id) === null) {
      removedIds.push(n.id)
      return false
    }
    return true
  })
  const index = new Map(next.map((n, i) => [n.id, i]))
  for (const [id, n] of snap) {
    if (n === null) continue
    const i = index.get(id)
    if (i === undefined) next.push(n)
    else next[i] = n
    changed.push(n)
  }
  return { nodes: next, changed, removedIds }
}

/** 履歴の箱。新しい操作をしたら、やり直しの列は捨てる */
export class History {
  private undoStack: HistoryEntry[] = []
  private redoStack: HistoryEntry[] = []

  push(entry: HistoryEntry): void {
    this.undoStack.push(entry)
    if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift()
    this.redoStack = []
  }

  /** 戻す記録を取り出す（やり直しの列へ移す） */
  takeUndo(): HistoryEntry | null {
    const e = this.undoStack.pop() ?? null
    if (e) this.redoStack.push(e)
    return e
  }

  /** やり直す記録を取り出す（元に戻すの列へ戻す） */
  takeRedo(): HistoryEntry | null {
    const e = this.redoStack.pop() ?? null
    if (e) this.undoStack.push(e)
    return e
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0
  }

  clear(): void {
    this.undoStack = []
    this.redoStack = []
  }
}
