import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { moveToTrash } from '../trash/trashApi'
import { useEditorStore } from './editorStore'
import styles from './MapEditor.module.css'

/**
 * マップ画面の右上の⋯メニュー（基本設計書 4章）。
 * いまは「ゴミ箱へ入れる」だけ。Markdownで書き出す・タグ（スマホ）などは後の工程でここに足す
 */
export const EditorMenu = ({ mapId }: { mapId: string }) => {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Escで閉じる
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const trash = async () => {
    setBusy(true)
    setError(null)
    try {
      // 書きかけの変更を先に保存してから、ゴミ箱へ入れる
      await useEditorStore.getState().flush()
      await moveToTrash(mapId)
      navigate('/maps', { replace: true })
    } catch {
      setError('ゴミ箱へ入れられませんでした')
      setBusy(false)
    }
  }

  return (
    <div className={styles.menuWrap}>
      <button
        type="button"
        className={styles.menuButton}
        aria-label="メニュー"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        ⋯
      </button>
      {open && (
        <>
          <div className={styles.menuBackdrop} onClick={() => setOpen(false)} />
          <div className={styles.menu} role="menu">
            <button type="button" role="menuitem" className={styles.menuItem} disabled={busy} onClick={() => void trash()}>
              {busy ? 'ゴミ箱へ入れています…' : 'ゴミ箱へ入れる'}
            </button>
            <p className={styles.menuNote}>ゴミ箱から30日以内なら戻せます</p>
            {error && <p className={styles.menuError}>{error}</p>}
          </div>
        </>
      )}
    </div>
  )
}
