// マップ画面で扱うデータの形

export type MapType = 'radial' | 'logic_tree' | 'why_tree' | 'three_split'

export const MAP_TYPES: readonly MapType[] = ['radial', 'logic_tree', 'why_tree', 'three_split']

export const MAP_TYPE_LABEL: Record<MapType, string> = {
  radial: '放射型',
  logic_tree: 'ロジックツリー',
  why_tree: 'Whyツリー',
  three_split: '3分け',
}

/** 型を選ぶ画面に出す説明（要件定義書 F-04） */
export const MAP_TYPE_GUIDE: Record<MapType, { when: string; example: string }> = {
  radial: {
    when: '頭の中のことを、順番を気にせず全部出したいとき',
    example: '例：真ん中に「最近のモヤモヤ」→ 思いつくままに周りへ',
  },
  logic_tree: {
    when: '大きなことを、小さく分けて考えたいとき',
    example: '例：「転職の準備」→ お金／スキル／時期',
  },
  why_tree: {
    when: '「なぜそうなるのか」を掘り下げたいとき',
    example: '例：「残業が多い」→ なぜ？ → 会議が長い → なぜ？',
  },
  three_split: {
    when: '事実と気持ちを分けて、次の一歩を決めたいとき',
    example: '例：テーマ → 事実／気持ち／やること',
  },
}

/** 並べ方。ロジックツリー・Whyツリー・3分けは同じ並べ方（左から右） */
export type LayoutKind = 'radial' | 'tree'

export const layoutKindOf = (type: MapType): LayoutKind => (type === 'radial' ? 'radial' : 'tree')

/** 画面側で持つノード。DBのnodesの1行に対応する */
export type EditorNode = {
  id: string
  mapId: string
  parentId: string | null
  isRoot: boolean
  content: string
  x: number | null
  y: number | null
  sortOrder: number
}

export const UNTITLED = '無題のマップ'

/** 一覧や見出しに出す、真ん中のノードの文字 */
export const titleOf = (rootContent: string | null | undefined): string => {
  const t = (rootContent ?? '').trim()
  return t === '' ? UNTITLED : t
}
