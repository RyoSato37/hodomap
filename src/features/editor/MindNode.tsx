import { memo, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { useEditorStore } from './editorStore'
import type { MindFlowNode } from './flowAdapter'
import { MAX_CONTENT } from './operations'
import styles from './MapEditor.module.css'

/**
 * ノード1つの見た目。
 * 線のつなぎ目（Handle）は、ツリーなら左（親から）と右（子へ）、放射型なら真ん中に置く。
 * つなぎ目そのものは見せない（線をつなぎ直す操作は後の工程で決める）
 */
export const MindNode = memo(({ id, data, selected }: NodeProps<MindFlowNode>) => {
  const editing = useEditorStore((s) => s.editingId === id)
  const isTree = data.layout === 'tree'
  const empty = data.content.trim() === ''
  const handleClass = isTree ? styles.handle : `${styles.handle} ${styles.handleCenter}`

  return (
    <div className={`${styles.node} ${data.isRoot ? styles.root : ''} ${selected ? styles.selected : ''}`}>
      <Handle type="target" position={isTree ? Position.Left : Position.Top} className={handleClass} isConnectable={false} />
      {editing ? (
        <NodeTextEditor id={id} initial={data.content} isRoot={data.isRoot} />
      ) : (
        <span className={empty ? styles.placeholder : undefined}>
          {empty ? (data.isRoot ? 'テーマを入力' : '（空）') : data.content}
        </span>
      )}
      <Handle type="source" position={isTree ? Position.Right : Position.Bottom} className={handleClass} isConnectable={false} />
    </div>
  )
})
MindNode.displayName = 'MindNode'

/** 文字の編集欄。Enterで確定（Shift+Enterで改行）、Escでやめる、Tabで確定して子を足す */
const NodeTextEditor = ({ id, initial, isRoot }: { id: string; initial: string; isRoot: boolean }) => {
  const [text, setText] = useState(initial)
  const ref = useRef<HTMLTextAreaElement>(null)
  const done = useRef(false) // Enterで確定したあと、フォーカスが外れたときにもう一度確定しないように
  const finishEdit = useEditorStore((s) => s.finishEdit)
  const addChild = useEditorStore((s) => s.addChild)

  // 足したばかりのノードは、React Flowが大きさを測り終えるまで一瞬見えない状態になり、その間はフォーカスできない。
  // 見えるようになるまで、数フレームだけ試し続ける
  useEffect(() => {
    let frame = 0
    let tries = 0
    const tryFocus = () => {
      const el = ref.current
      if (!el) return
      el.focus()
      if (document.activeElement === el) {
        el.select()
        return
      }
      if (++tries < 30) frame = requestAnimationFrame(tryFocus)
    }
    tryFocus()
    return () => cancelAnimationFrame(frame)
  }, [])

  const finish = (value: string | null) => {
    if (done.current) return
    done.current = true
    finishEdit(id, value)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation() // 画面全体のキー操作（Deleteで削除など）が動かないように
    // 日本語入力の変換中のEnterは、変換の確定なので無視する
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      finish(text)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      finish(null)
    } else if (e.key === 'Tab') {
      e.preventDefault()
      finish(text)
      addChild(id)
    }
  }

  return (
    <textarea
      ref={ref}
      className={`${styles.editor} nodrag nowheel nopan`}
      value={text}
      rows={Math.max(1, text.split('\n').length)}
      maxLength={MAX_CONTENT}
      placeholder={isRoot ? 'テーマを入力' : ''}
      aria-label="ノードの文字"
      onChange={(e) => setText(e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => finish(text)}
    />
  )
}
