// 画面側のノード（EditorNode）を、React Flowが描ける形（ノードと線）に変える
import type { Edge, Node } from '@xyflow/react'
import { computeLayout } from './layout'
import { layoutKindOf, type EditorNode, type LayoutKind, type MapType } from './model'
import { sanitize } from './tree'

export type MindNodeData = {
  content: string
  isRoot: boolean
  /** 並べ方（線をどこから出すかが変わる） */
  layout: LayoutKind
}

export type MindFlowNode = Node<MindNodeData, 'mind'>

export const toFlow = (type: MapType, rawNodes: readonly EditorNode[]): { nodes: MindFlowNode[]; edges: Edge[] } => {
  // 循環などの壊れたデータは、浮いたノードとして扱う（無限ループしないための守り）
  const nodes = sanitize(rawNodes)
  const positions = computeLayout(type, nodes)
  const layout = layoutKindOf(type)

  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      type: 'mind',
      position: positions.get(n.id) ?? { x: 0, y: 0 },
      data: { content: n.content, isRoot: n.isRoot, layout },
    })),
    edges: nodes
      .filter((n) => n.parentId !== null)
      .map((n) => ({
        id: `${n.parentId}->${n.id}`,
        source: n.parentId!,
        target: n.id,
        type: layout === 'radial' ? 'straight' : 'default',
      })),
  }
}
