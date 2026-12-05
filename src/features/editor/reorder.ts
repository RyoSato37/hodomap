// ドラッグで兄弟の順番を入れ替える（2026-12-05決定）
// ドラッグ中に、同じ親の兄弟のあいだに近づいたら「入る場所」を線で見せる。
// 線が出ているときに離したら順番を入れ替え、出ていなければ今までどおり自由に移動する
import { RADIAL_GAP, TREE_GAP_X, TREE_GAP_Y, type Point } from './layout'
import { layoutKindOf, type EditorNode, type MapType } from './model'
import { childrenMap } from './tree'

/** 入る場所。index＝自分を除いた兄弟の中で何番目に入るか、line＝画面に出す線（マップ上の座標） */
export type Slot = { index: number; line: { from: Point; to: Point } }

const LINE_EXTRA = 12 // 線を、動かしているノードの幅より左右にこれだけ長くする
const TREE_NEAR_X = TREE_GAP_X * 0.4 // 兄弟の列から横にこれ以上離れたら、入れ替えではなく自由な移動
const RADIAL_NEAR = RADIAL_GAP * 0.4 // 兄弟の円からこれ以上離れたら、自由な移動
const RADIAL_MARGIN = 0.35 // 放射型で、兄弟の並びの端からどこまでを「近い」とするか（角度）

const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

/** ツリー（左→右）：兄弟は縦に並ぶので、上下の位置で入る場所を決める */
const treeSlot = (others: Point[], at: Point, half: number): Slot | null => {
  const sorted = [...others].sort((a, b) => a.y - b.y)
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  if (at.y < first.y - TREE_GAP_Y || at.y > last.y + TREE_GAP_Y) return null
  const index = sorted.filter((p) => p.y < at.y).length
  // 線は、入る場所のとなりの兄弟の列に出す（手で動かした兄弟が遠くにいても、ずれないように）
  const above = sorted[index - 1]
  const below = sorted[index]
  const colX = above && below ? (above.x + below.x) / 2 : (above ?? below).x
  if (Math.abs(at.x - colX) > TREE_NEAR_X) return null
  const lineY = !above ? below.y - TREE_GAP_Y / 2 : !below ? above.y + TREE_GAP_Y / 2 : (above.y + below.y) / 2
  return { index, line: { from: { x: colX - half, y: lineY }, to: { x: colX + half, y: lineY } } }
}

/** 真上を0として時計回りに測った角度（0〜2π）。放射型は兄弟がこの順に並ぶ */
const angleFrom = (center: Point, p: Point) => {
  const a = Math.atan2(p.y - center.y, p.x - center.x) + Math.PI / 2
  return ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
}

/** 放射型：兄弟は真ん中のまわりの円に並ぶので、角度で入る場所を決める */
const radialSlot = (others: Point[], center: Point, at: Point, half: number): Slot | null => {
  const dist = (p: Point) => Math.hypot(p.x - center.x, p.y - center.y)
  const r = average(others.map(dist))
  if (Math.abs(dist(at) - r) > RADIAL_NEAR) return null
  const angles = others.map((p) => angleFrom(center, p)).sort((a, b) => a - b)
  const a = angleFrom(center, at)
  if (a < angles[0] - RADIAL_MARGIN || a > angles[angles.length - 1] + RADIAL_MARGIN) return null
  const index = angles.filter((x) => x < a).length
  const lineAngle =
    index === 0
      ? angles[0] - RADIAL_MARGIN / 2
      : index === angles.length
        ? angles[angles.length - 1] + RADIAL_MARGIN / 2
        : (angles[index - 1] + angles[index]) / 2
  const point = (radius: number): Point => ({
    x: center.x + radius * Math.cos(lineAngle - Math.PI / 2),
    y: center.y + radius * Math.sin(lineAngle - Math.PI / 2),
  })
  return { index, line: { from: point(r - half), to: point(r + half) } }
}

/**
 * ドラッグ中のノード（dragId）を at に置いたら、兄弟のどこに入るか。
 * positions＝ドラッグを始める前の画面の位置。nodeWidth＝動かしているノードの幅（線の長さをこれに合わせる）。
 * 入れ替えにならない（近くない・今と同じ場所・兄弟がいない）ならnull
 */
export const findSlot = (
  type: MapType,
  nodes: readonly EditorNode[],
  positions: ReadonlyMap<string, Point>,
  dragId: string,
  at: Point,
  nodeWidth = 120,
): Slot | null => {
  const half = nodeWidth / 2 + LINE_EXTRA
  const target = nodes.find((n) => n.id === dragId)
  if (!target || target.parentId === null) return null // 真ん中・浮いたノードには兄弟がない
  const siblings = childrenMap(nodes).get(target.parentId) ?? []
  const current = siblings.findIndex((s) => s.id === dragId)
  const others: Point[] = []
  for (const s of siblings) {
    if (s.id === dragId) continue
    const p = positions.get(s.id)
    if (!p) return null
    others.push(p)
  }
  if (others.length === 0) return null

  let slot: Slot | null
  if (layoutKindOf(type) === 'tree') {
    slot = treeSlot(others, at, half)
  } else {
    const root = nodes.find((n) => n.isRoot)
    const center = root ? positions.get(root.id) : undefined
    slot = center ? radialSlot(others, center, at, half) : null
  }
  return slot && slot.index !== current ? slot : null
}
