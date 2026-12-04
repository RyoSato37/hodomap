import { memo } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { MindFlowNode } from './flowAdapter'
import styles from './MapEditor.module.css'

/**
 * ノード1つの見た目。
 * 線のつなぎ目（Handle）は、ツリーなら左（親から）と右（子へ）、放射型なら真ん中に置く。
 * つなぎ目そのものは見せない（線をつなぎ直す操作は後の工程で決める）
 */
export const MindNode = memo(({ data, selected }: NodeProps<MindFlowNode>) => {
  const isTree = data.layout === 'tree'
  const empty = data.content.trim() === ''
  return (
    <div className={`${styles.node} ${data.isRoot ? styles.root : ''} ${selected ? styles.selected : ''}`}>
      <Handle
        type="target"
        position={isTree ? Position.Left : Position.Top}
        className={isTree ? styles.handle : `${styles.handle} ${styles.handleCenter}`}
        isConnectable={false}
      />
      <span className={empty ? styles.placeholder : undefined}>
        {empty ? (data.isRoot ? 'テーマを入力' : '（空）') : data.content}
      </span>
      <Handle
        type="source"
        position={isTree ? Position.Right : Position.Bottom}
        className={isTree ? styles.handle : `${styles.handle} ${styles.handleCenter}`}
        isConnectable={false}
      />
    </div>
  )
})
MindNode.displayName = 'MindNode'
