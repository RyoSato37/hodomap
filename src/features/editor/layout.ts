// 自動配置（詳細設計書 5章）
// x・yが空のノードの位置を計算する。手で動かしたノード（x・yあり）はその位置を守り、
// その下の枝は「動かしたノードを起点に」並べる。浮いたノードの枝も同じ。
import { hierarchy, tree, type HierarchyPointNode } from 'd3-hierarchy'
import { childrenMap, sanitize } from './tree'
import { layoutKindOf, type EditorNode, type MapType } from './model'

export type Point = { x: number; y: number }

export const TREE_GAP_X = 240 // 階層の間隔（横）
export const TREE_GAP_Y = 64 // 兄弟の間隔（縦）
export const RADIAL_GAP = 200 // 放射型の1段ごとの半径

// ノードの高さの見積もり（画面のノードは幅180pxで折り返すので、文字数から行数を見積もる）
const CHARS_PER_LINE = 10
const LINE_HEIGHT = 21
const ONE_LINE_HEIGHT = 40
const NODE_MARGIN = 16 // 縦に並んだノードどうしの最低のすき間

/** ノードの高さの見積もり。長い文字が折り返して、下の兄弟と重ならないようにするために使う */
export const estimateHeight = (content: string): number => {
  const lines = content
    .split('\n')
    .reduce((sum, line) => sum + Math.max(1, Math.ceil([...line].length / CHARS_PER_LINE)), 0)
  return ONE_LINE_HEIGHT + (lines - 1) * LINE_HEIGHT
}

type Item = { node: EditorNode; children: Item[] }

const toItem = (n: EditorNode, kids: Map<string | null, EditorNode[]>, seen: Set<string>): Item => {
  seen.add(n.id)
  return {
    node: n,
    children: (kids.get(n.id) ?? []).filter((c) => !seen.has(c.id)).map((c) => toItem(c, kids, seen)),
  }
}

/** 起点を(0,0)にしたときの相対位置 */
const relativeLayout = (top: Item, kind: 'radial' | 'tree'): Map<string, Point> => {
  const h = hierarchy(top, (d) => d.children)
  const result = new Map<string, Point>()
  if (kind === 'tree') {
    // 隣り合うノードの間隔を、2つの高さに合わせて広げる（1行どうしならTREE_GAP_Yのまま）
    const laid = tree<Item>()
      .nodeSize([TREE_GAP_Y, TREE_GAP_X])
      .separation((a, b) => {
        const need = (estimateHeight(a.data.node.content) + estimateHeight(b.data.node.content)) / 2 + NODE_MARGIN
        const base = a.parent === b.parent ? 1 : 1.25
        return Math.max(base, need / TREE_GAP_Y)
      })(h)
    laid.each((p: HierarchyPointNode<Item>) => {
      // d3は縦向きなので、x(兄弟方向)とy(深さ)を入れ替えて左から右にする
      result.set(p.data.node.id, { x: p.y, y: p.x })
    })
  } else {
    const laid = tree<Item>()
      .size([2 * Math.PI, 1])
      .separation((a, b) => (a.parent === b.parent ? 1 : 2) / Math.max(a.depth, 1))(h)
    laid.each((p: HierarchyPointNode<Item>) => {
      const r = p.depth * RADIAL_GAP
      const angle = p.x - Math.PI / 2
      result.set(p.data.node.id, { x: r * Math.cos(angle), y: r * Math.sin(angle) })
    })
  }
  return result
}

export const computeLayout = (type: MapType, rawNodes: readonly EditorNode[]): Map<string, Point> => {
  const nodes = sanitize(rawNodes)
  const kids = childrenMap(nodes)
  const kind = layoutKindOf(type)
  const positions = new Map<string, Point>()

  const place = (top: EditorNode, origin: Point) => {
    const seen = new Set<string>()
    const rel = relativeLayout(toItem(top, kids, seen), kind)
    // 上からたどり、手で動かしたノードがあれば、そこから下をずらす
    const walk = (n: EditorNode, offset: Point) => {
      const r = rel.get(n.id) ?? { x: 0, y: 0 }
      const auto = { x: origin.x + r.x + offset.x, y: origin.y + r.y + offset.y }
      const manual = n.x !== null && n.y !== null ? { x: n.x, y: n.y } : null
      const pos = manual ?? auto
      positions.set(n.id, pos)
      const nextOffset = manual ? { x: offset.x + (manual.x - auto.x), y: offset.y + (manual.y - auto.y) } : offset
      for (const c of kids.get(n.id) ?? []) if (!positions.has(c.id)) walk(c, nextOffset)
    }
    walk(top, { x: 0, y: 0 })
  }

  const root = nodes.find((n) => n.isRoot)
  if (root) place(root, { x: 0, y: 0 })
  for (const f of kids.get(null) ?? []) {
    if (f.isRoot) continue
    place(f, { x: f.x ?? 0, y: f.y ?? 0 })
  }
  return positions
}
