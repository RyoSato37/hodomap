// 親子関係の計算（接続のルール：詳細設計書 5章）
import type { EditorNode } from './model'

/** 親ごとの子の一覧（sortOrder順）。キーnullは親がいないノード（真ん中と浮いたノード） */
export const childrenMap = (nodes: readonly EditorNode[]): Map<string | null, EditorNode[]> => {
  const map = new Map<string | null, EditorNode[]>()
  for (const n of nodes) {
    const list = map.get(n.parentId) ?? []
    list.push(n)
    map.set(n.parentId, list)
  }
  for (const list of map.values()) list.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
  return map
}

/** idのノードとその子孫すべてのid（枝ごと削除・元に戻すで使う） */
export const subtreeIds = (nodes: readonly EditorNode[], id: string): string[] => {
  const kids = childrenMap(nodes)
  const result: string[] = []
  const seen = new Set<string>()
  const stack = [id]
  while (stack.length) {
    const cur = stack.pop()!
    if (seen.has(cur)) continue // 循環していても止まる
    seen.add(cur)
    result.push(cur)
    for (const c of kids.get(cur) ?? []) stack.push(c.id)
  }
  return result
}

export type ConnectCheck = { ok: true } | { ok: false; reason: string }

/**
 * childを newParentId の子にしてよいか。
 * 親は最大1つ・自分自身や自分の子孫にはつなげない・真ん中は誰の子にもならない・別のマップにはつなげない
 */
export const canConnect = (
  nodes: readonly EditorNode[],
  childId: string,
  newParentId: string,
): ConnectCheck => {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const child = byId.get(childId)
  const parent = byId.get(newParentId)
  if (!child || !parent) return { ok: false, reason: 'ノードが見つかりません' }
  if (child.isRoot) return { ok: false, reason: '真ん中のノードは誰かの子にできません' }
  if (child.mapId !== parent.mapId) return { ok: false, reason: '別のマップのノードにはつなげません' }
  if (childId === newParentId) return { ok: false, reason: '自分自身にはつなげません' }
  if (subtreeIds(nodes, childId).includes(newParentId)) {
    return { ok: false, reason: '自分の子や孫にはつなげません' }
  }
  return { ok: true }
}

/**
 * 読み込んだデータの守り。
 * 親が見つからないノードや、循環しているノードは「浮いたノード」として扱う（無限ループを防ぐ）
 */
export const sanitize = (nodes: readonly EditorNode[]): EditorNode[] => {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const broken = new Set<string>()
  for (const n of nodes) {
    if (n.parentId === null) continue
    if (!byId.has(n.parentId)) {
      broken.add(n.id)
      continue
    }
    // 親をたどって、自分に戻ってきたら循環
    const seen = new Set<string>([n.id])
    let cur = byId.get(n.parentId)
    while (cur && cur.parentId !== null) {
      if (seen.has(cur.id)) break
      seen.add(cur.id)
      cur = byId.get(cur.parentId)
    }
    // 自分自身に戻ってきたときだけ「循環の中にいる」とみなす（循環にぶら下がっているだけのノードはそのまま）
    if (cur && cur.id === n.id && cur.parentId !== null) broken.add(n.id)
  }
  if (broken.size === 0) return nodes.slice()
  return nodes.map((n) =>
    broken.has(n.id) ? { ...n, parentId: null, x: n.x ?? 0, y: n.y ?? 0 } : n,
  )
}

/** 保存用に、親が先・子が後になるよう並べる（同じ回に送る中で親より先に子を送らない） */
export const parentsFirst = <T extends { id: string }>(
  rows: readonly T[],
  parentOf: (row: T) => string | null,
): T[] => {
  const inBatch = new Map(rows.map((r) => [r.id, r]))
  const depth = new Map<string, number>()
  const depthOf = (r: T, guard: Set<string>): number => {
    const cached = depth.get(r.id)
    if (cached !== undefined) return cached
    const pid = parentOf(r)
    const parent = pid ? inBatch.get(pid) : undefined
    if (!parent || guard.has(r.id)) {
      depth.set(r.id, 0)
      return 0
    }
    guard.add(r.id)
    const d = depthOf(parent, guard) + 1
    depth.set(r.id, d)
    return d
  }
  return rows
    .map((r, i) => ({ r, i, d: depthOf(r, new Set()) }))
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .map((x) => x.r)
}
