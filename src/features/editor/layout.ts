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

// ノードの幅の見積もり（画面のノードは最大180px。短い文字なら細い）
const MAX_WIDTH = 180
const CHAR_WIDTH = 15
const PADDING_X = 40
const MIN_WIDTH = 56

/** ノードの幅の見積もり。重なりの判定に使う */
export const estimateWidth = (content: string): number => {
  const longest = Math.max(0, ...content.split('\n').map((line) => [...line].length))
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, longest * CHAR_WIDTH + PADDING_X))
}

type Box = { x: number; y: number; w: number; h: number } // x・yは真ん中
const OVERLAP_GAP = 8 // 重なりとみなす、ノードどうしのすき間
const CELL = 200 // 重なりを速く調べるための升目の大きさ

const boxOf = (n: EditorNode, p: Point): Box => ({ x: p.x, y: p.y, w: estimateWidth(n.content), h: estimateHeight(n.content) })

const overlaps = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w + OVERLAP_GAP * 2 && Math.abs(a.y - b.y) * 2 < a.h + b.h + OVERLAP_GAP * 2

/** 置いたノードの箱を升目ごとに覚えて、ぶつかる箱を速く探す（ノードが数千あっても重くならないように） */
class BoxGrid {
  private cells = new Map<string, Box[]>()
  private keys(b: Box): string[] {
    const keys: string[] = []
    for (let cx = Math.floor((b.x - b.w / 2) / CELL); cx <= Math.floor((b.x + b.w / 2) / CELL); cx++)
      for (let cy = Math.floor((b.y - b.h / 2) / CELL); cy <= Math.floor((b.y + b.h / 2) / CELL); cy++) keys.push(`${cx},${cy}`)
    return keys
  }
  add(b: Box) {
    for (const k of this.keys(b)) {
      const list = this.cells.get(k)
      if (list) list.push(b)
      else this.cells.set(k, [b])
    }
  }
  /** bとぶつかる箱（なければnull） */
  hit(b: Box): Box | null {
    for (const k of this.keys(b)) for (const o of this.cells.get(k) ?? []) if (o !== b && overlaps(o, b)) return o
    return null
  }
}

const MAX_PUSH = 200 // ずらす回数の上限（無限ループしないための守り）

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
  // 手で動かしたノードは先に場所が決まっているので、自動で置くノードはそれをよけて置く
  const grid = new BoxGrid()
  for (const n of nodes) if (n.x !== null && n.y !== null) grid.add(boxOf(n, { x: n.x, y: n.y }))
  const center = (() => {
    const r = nodes.find((n) => n.isRoot)
    return r && r.x !== null && r.y !== null ? { x: r.x, y: r.y } : { x: 0, y: 0 }
  })()

  /** 自動で置くノードが何かとぶつかったら、ツリーは下へ、放射型は外側へずらす */
  const avoid = (n: EditorNode, p: Point): Point => {
    const box = boxOf(n, p)
    for (let i = 0; i < MAX_PUSH; i++) {
      const other = grid.hit(box)
      if (!other) break
      if (kind === 'tree') {
        box.y = other.y + (other.h + box.h) / 2 + OVERLAP_GAP * 2
      } else {
        const dx = box.x - center.x
        const dy = box.y - center.y
        const len = Math.hypot(dx, dy) || 1
        box.x += (dx / len) * (box.h + OVERLAP_GAP)
        box.y += (dy / len) * (box.h + OVERLAP_GAP)
      }
    }
    grid.add(box)
    return { x: box.x, y: box.y }
  }

  const place = (top: EditorNode, origin: Point) => {
    const seen = new Set<string>()
    const rel = relativeLayout(toItem(top, kids, seen), kind)
    // 上からたどり、手で動かしたノードがあれば、そこから下をずらす
    const walk = (n: EditorNode, offset: Point) => {
      const r = rel.get(n.id) ?? { x: 0, y: 0 }
      const auto = { x: origin.x + r.x + offset.x, y: origin.y + r.y + offset.y }
      const manual = n.x !== null && n.y !== null ? { x: n.x, y: n.y } : null
      const pos = manual ?? avoid(n, auto)
      positions.set(n.id, pos)
      // 手で動かした・よけてずらしたぶんは、その下の枝も一緒にずらす
      const nextOffset = { x: offset.x + (pos.x - auto.x), y: offset.y + (pos.y - auto.y) }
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
