import { useEditorStore } from './editorStore'
import styles from './MapEditor.module.css'

/**
 * 画面下のツールバー。
 * スマホ：選んだノードに対する「＋子・＋下・削除」（片手で親指が届く位置）
 * PC：キー操作の案内と、同じボタン（キーを知らなくても使えるように）
 */
export const EditorToolbar = () => {
  const selected = useEditorStore((s) => s.nodes.find((n) => n.id === s.selectedId) ?? null)
  const editing = useEditorStore((s) => s.editingId !== null)
  // 手で動かしたノードがあるとき（浮いたノードは除く）だけ「整列し直す」を押せる
  const hasMoved = useEditorStore((s) => s.nodes.some((n) => (n.parentId !== null || n.isRoot) && n.x !== null))
  const canUndo = useEditorStore((s) => s.canUndo)
  const canRedo = useEditorStore((s) => s.canRedo)
  const { addChild, addSiblingBelow, remove, resetLayout, undo, redo } = useEditorStore.getState()
  const disabled = !selected || editing

  return (
    <div className={styles.toolbar}>
      <p className={styles.keyHint}>
        クリックで選ぶ／ダブルクリックで編集／ドラッグで枝ごと移動　Tab：子を追加　Enter：下に追加　Delete：削除　⌘Z：元に戻す
      </p>
      <div className={styles.toolbarButtons}>
        <button type="button" className="secondary" disabled={disabled} onClick={() => selected && addChild(selected.id)}>
          ＋子
        </button>
        <button
          type="button"
          className="secondary"
          disabled={disabled}
          onClick={() => selected && addSiblingBelow(selected.id)}
        >
          ＋下
        </button>
        <button
          type="button"
          className="secondary"
          disabled={disabled || selected?.isRoot}
          aria-label="削除"
          onClick={() => selected && remove(selected.id)}
        >
          🗑
        </button>
        <button type="button" className="secondary" disabled={!canUndo || editing} aria-label="元に戻す" title="元に戻す" onClick={undo}>
          ↶
        </button>
        <button type="button" className="secondary" disabled={!canRedo || editing} aria-label="やり直す" title="やり直す" onClick={redo}>
          ↷
        </button>
        <button type="button" className="secondary" disabled={!hasMoved || editing} aria-label="整列し直す" onClick={resetLayout}>
          <span className={styles.longLabel}>整列し直す</span>
          <span className={styles.shortLabel}>整列</span>
        </button>
      </div>
    </div>
  )
}
