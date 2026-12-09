// ノードの追加・削除・書き換え（画面に依存しない計算だけ。テストしやすいようにここへ集める）
// どの関数も元の配列は変えずに新しい配列を返し、保存が必要なノード（changed）と消えたid（removedIds）も返す
import type { EditorNode } from './model'
import type { Point } from './layout'
import { canConnect, childrenMap, subtreeIds } from './tree'

export type OpResult = {
  nodes: EditorNode[]
  /** 保存（upsert）が必要なノード */
  changed: EditorNode[]
  /** 消えたノードのid */
  removedIds: string[]
}

/** 文字の上限（DBのチェック制約と同じ：詳細設計書 6章） */
export const MAX_CONTENT = 1000

const blank = (mapId: string, id: string, parentId: string, sortOrder: number): EditorNode => ({
  id,
  mapId,
  parentId,
  isRoot: false,
  content: '',
  x: null,
  y: null,
  sortOrder,
})

/** parentIdの子の一番最後に、空のノードを足す */
export const addChild = (nodes: readonly EditorNode[], parentId: string, newId: string): OpResult | null => {
  const parent = nodes.find((n) => n.id === parentId)
  if (!parent) return null
  const siblings = childrenMap(nodes).get(parentId) ?? []
  const last = siblings.at(-1)
  const added = blank(parent.mapId, newId, parentId, last ? last.sortOrder + 1 : 0)
  return { nodes: [...nodes, added], changed: [added], removedIds: [] }
}

/**
 * idのすぐ下（同じ親の次）に、空のノードを足す。後ろの兄弟は並び順を1つずつ下げる。
 * 真ん中・浮いたノード（親がいない）は兄弟を作れないので、子を足す
 */
export const addSiblingBelow = (nodes: readonly EditorNode[], id: string, newId: string): OpResult | null => {
  const target = nodes.find((n) => n.id === id)
  if (!target) return null
  if (target.parentId === null) return addChild(nodes, id, newId)

  const siblings = childrenMap(nodes).get(target.parentId) ?? []
  const index = siblings.findIndex((s) => s.id === id)
  // 並び順を0,1,2…に振り直し、targetの次に新しいノードを入れる
  const order = [...siblings.slice(0, index + 1).map((s) => s.id), newId, ...siblings.slice(index + 1).map((s) => s.id)]
  const added = blank(target.mapId, newId, target.parentId, 0)
  const changed: EditorNode[] = []
  const next = [...nodes, added].map((n) => {
    const pos = order.indexOf(n.id)
    if (pos === -1) return n // 兄弟でないノードはそのまま
    if (n.id !== newId && n.sortOrder === pos) return n // 並び順が変わらない兄弟もそのまま
    const updated = { ...n, sortOrder: pos }
    changed.push(updated)
    return updated
  })
  return { nodes: next, changed, removedIds: [] }
}

/** idのノードを枝ごと消す。真ん中は消せない（nullを返す） */
export const removeBranch = (nodes: readonly EditorNode[], id: string): (OpResult & { nextSelectedId: string | null }) | null => {
  const target = nodes.find((n) => n.id === id)
  if (!target || target.isRoot) return null
  const removed = new Set(subtreeIds(nodes, id))
  // 消したあとは、上の兄弟 → 親 の順に選び直す（続けて操作しやすいように）
  const siblings = target.parentId === null ? [] : (childrenMap(nodes).get(target.parentId) ?? [])
  const above = siblings[siblings.findIndex((s) => s.id === id) - 1]
  return {
    nodes: nodes.filter((n) => !removed.has(n.id)),
    changed: [],
    removedIds: [...removed],
    nextSelectedId: above?.id ?? target.parentId,
  }
}

/** 文字を書き換える。前後の空白・改行は落とし、上限で切る。変わらなければnull */
export const setContent = (nodes: readonly EditorNode[], id: string, content: string): OpResult | null => {
  const target = nodes.find((n) => n.id === id)
  if (!target) return null
  const cleaned = [...content.trim()].slice(0, MAX_CONTENT).join('')
  if (cleaned === target.content) return null
  const updated = { ...target, content: cleaned }
  return { nodes: nodes.map((n) => (n.id === id ? updated : n)), changed: [updated], removedIds: [] }
}


/**
 * ドラッグで枝ごと動かす（詳細設計書 5章「ドラッグ」）。
 * 動かしたノードに新しい位置を入れ、下の枝で位置を持っているノードは同じだけずらす。
 * 位置を持っていない子孫は自動配置が「動かしたノードを起点に」並べるので、そのまま一緒に動く。
 * from＝ドラッグを始めたときに画面に出ていた位置、to＝離した位置。ほとんど動いていなければnull
 */
export const moveBranch = (nodes: readonly EditorNode[], id: string, from: Point, to: Point): OpResult | null => {
  const target = nodes.find((n) => n.id === id)
  if (!target) return null
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return null

  const descendants = new Set(subtreeIds(nodes, id).filter((d) => d !== id))
  const changed: EditorNode[] = []
  const next = nodes.map((n) => {
    if (n.id === id) {
      const updated = { ...n, x: Math.round(to.x), y: Math.round(to.y) }
      changed.push(updated)
      return updated
    }
    if (descendants.has(n.id) && n.x !== null && n.y !== null) {
      const updated = { ...n, x: Math.round(n.x + dx), y: Math.round(n.y + dy) }
      changed.push(updated)
      return updated
    }
    return n
  })
  return { nodes: next, changed, removedIds: [] }
}

/**
 * 整列し直す：手で動かした位置を消して、自動配置に戻す。
 * 浮いたノード（親がいない・真ん中でない）は位置がないと置き場所が決まらないので、位置を残す
 */
export const resetLayout = (nodes: readonly EditorNode[]): OpResult | null => {
  const changed: EditorNode[] = []
  const next = nodes.map((n) => {
    const floating = n.parentId === null && !n.isRoot
    if (floating || (n.x === null && n.y === null)) return n
    const updated = { ...n, x: null, y: null }
    changed.push(updated)
    return updated
  })
  return changed.length ? { nodes: next, changed, removedIds: [] } : null
}

/**
 * 兄弟の順番を入れ替える（ドラッグで入れ替え）。idを、自分を除いた兄弟のtoIndex番目に入れる。
 * 動かした枝は自動配置の位置に吸い付かせる（手で動かした位置を消す）。順番が変わらなければnull
 */
export const reorderSibling = (nodes: readonly EditorNode[], id: string, toIndex: number): OpResult | null => {
  const target = nodes.find((n) => n.id === id)
  if (!target || target.parentId === null) return null
  const siblings = childrenMap(nodes).get(target.parentId) ?? []
  const others = siblings.filter((s) => s.id !== id).map((s) => s.id)
  const index = Math.min(Math.max(Math.round(toIndex), 0), others.length)
  const order = [...others.slice(0, index), id, ...others.slice(index)]
  if (order.every((oid, k) => siblings[k]?.id === oid)) return null

  const branch = new Set(subtreeIds(nodes, id))
  const changed: EditorNode[] = []
  const next = nodes.map((n) => {
    let updated = n
    const pos = order.indexOf(n.id)
    if (pos !== -1 && n.sortOrder !== pos) updated = { ...updated, sortOrder: pos }
    if (branch.has(n.id) && (n.x !== null || n.y !== null)) updated = { ...updated, x: null, y: null }
    if (updated !== n) changed.push(updated)
    return updated
  })
  return { nodes: next, changed, removedIds: [] }
}

/**
 * 線を切る（要件定義書：線を切ったノードは浮いたノードとして残る）。
 * 親とのつながりを外し、今画面に出ている位置（at）をx・yに入れる。下の枝は一緒についてくる。
 * 真ん中・もともと浮いているノードは切れない（null）
 */
export const detachBranch = (nodes: readonly EditorNode[], id: string, at: Point): OpResult | null => {
  const target = nodes.find((n) => n.id === id)
  if (!target || target.isRoot || target.parentId === null) return null
  const updated = { ...target, parentId: null, sortOrder: 0, x: Math.round(at.x), y: Math.round(at.y) }
  return { nodes: nodes.map((n) => (n.id === id ? updated : n)), changed: [updated], removedIds: [] }
}

/**
 * つなぎ直す：idのノードを、newParentIdの子の一番最後に入れる。
 * つなげてよいかは canConnect で先に確かめる（自分自身・自分の子孫・真ん中は不可）。
 * 動かした枝は、新しい場所の自動配置に吸い付かせる（手で動かした位置を消す）。
 * すでにその親の子なら何もしない（null）
 */
export const reconnectBranch = (nodes: readonly EditorNode[], id: string, newParentId: string): OpResult | null => {
  if (!canConnect(nodes, id, newParentId).ok) return null
  const target = nodes.find((n) => n.id === id)
  if (!target || target.parentId === newParentId) return null
  const siblings = childrenMap(nodes).get(newParentId) ?? []
  const last = siblings.at(-1)
  const branch = new Set(subtreeIds(nodes, id))
  const changed: EditorNode[] = []
  const next = nodes.map((n) => {
    let updated = n
    if (n.id === id) updated = { ...n, parentId: newParentId, sortOrder: last ? last.sortOrder + 1 : 0 }
    if (branch.has(n.id) && (n.x !== null || n.y !== null)) updated = { ...updated, x: null, y: null }
    if (updated !== n) changed.push(updated)
    return updated
  })
  return { nodes: next, changed, removedIds: [] }
}

/** どこにもつながらない、浮いたノードを at の位置に足す（PCは空白をダブルクリック、スマホは長押し） */
export const addFloating = (nodes: readonly EditorNode[], newId: string, at: Point): OpResult | null => {
  const mapId = nodes[0]?.mapId
  if (!mapId) return null
  const added: EditorNode = {
    id: newId,
    mapId,
    parentId: null,
    isRoot: false,
    content: '',
    x: Math.round(at.x),
    y: Math.round(at.y),
    sortOrder: 0,
  }
  return { nodes: [...nodes, added], changed: [added], removedIds: [] }
}
