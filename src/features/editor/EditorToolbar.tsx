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
  const { addChild, addSiblingBelow, remove } = useEditorStore.getState()
  const disabled = !selected || editing

  return (
    <div className={styles.toolbar}>
      <p className={styles.keyHint}>
        クリックで選ぶ／ダブルクリックで編集　Tab：子を追加　Enter：下に追加　Delete：削除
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
      </div>
    </div>
  )
}
