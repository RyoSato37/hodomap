// 白紙で迷わないためのガイド（構想メモ「白紙で迷う人への簡単なガイド」①・2026-12-07）
// 空のノードに、型と場所に合わせた薄い問いかけを出す。書き始めたら消える（入力欄のplaceholder）。
// 問いかけは答えを出さず、本人が考えるきっかけだけを渡す。
// 編集欄の幅（150px＝全角10文字）に収まるよう、10文字以内にする
import type { EditorNode, MapType } from './model'

/** 真ん中のノードの問いかけ */
const ROOT_HINT: Record<MapType, string> = {
  radial: '今、頭にあること',
  logic_tree: '分けて考えたいこと',
  why_tree: '気になっていること',
  three_split: '今、頭にあること',
}

/** 3分けの3つの見出し（DBの create_map が最初に作る文字）の下に出す問いかけ */
const THREE_SPLIT_HINT: Record<string, string> = {
  事実: '何があった？',
  気持ち: 'どう感じた？',
  やること: '次に何をする？',
}

/** 真ん中以外のノードの問いかけ（型ごと） */
const CHILD_HINT: Record<MapType, string> = {
  radial: 'ほかに浮かぶことは？',
  logic_tree: '分けると何がある？',
  why_tree: 'なぜそうなった？',
  three_split: '思いつくこと',
}

/**
 * 空のノードに出す問いかけ。
 * 3分けでは、そのノードがどの見出し（事実・気持ち・やること）の下にあるかで変える。
 * 見出しの文字を書き換えていたら、ふつうの問いかけにする
 */
export const hintFor = (type: MapType, node: EditorNode, byId: ReadonlyMap<string, EditorNode>): string => {
  if (node.isRoot) return ROOT_HINT[type]
  if (type === 'three_split') {
    const heading = headingOf(node, byId)
    const hint = heading ? THREE_SPLIT_HINT[heading.content.trim()] : undefined
    if (hint) return hint
  }
  return CHILD_HINT[type]
}

/** 真ん中のすぐ下にある祖先（3分けの見出し）を探す。自分が見出しなら null（見出しの下ではない） */
const headingOf = (node: EditorNode, byId: ReadonlyMap<string, EditorNode>): EditorNode | null => {
  let current = node
  const seen = new Set<string>() // 壊れたデータで回り続けないための守り
  while (current.parentId !== null && !seen.has(current.id)) {
    seen.add(current.id)
    const parent = byId.get(current.parentId)
    if (!parent) return null
    if (parent.isRoot) return current === node ? null : current
    current = parent
  }
  return null
}
