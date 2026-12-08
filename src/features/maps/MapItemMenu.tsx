// トップ画面の、マップ1枚ごとの「…」メニュー（2026-12-08）。
// PCでもスマホでも使える、ゴミ箱へ入れる基本の方法。ドラッグでゴミ箱へ落とすのはPCだけの近道
import { useEffect, useState } from 'react'
import styles from './MapListPage.module.css'

type Props = {
  /** 読み上げ用。どのマップのメニューかを伝える */
  title: string
  onTrash: () => void
}

export const MapItemMenu = ({ title, onTrash }: Props) => {
  const [open, setOpen] = useState(false)

  // Escで閉じる
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button
        type="button"
        className={styles.itemMore}
        aria-label={`「${title}」のメニュー`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        …
      </button>
      {open && (
        <>
          <div className={styles.popBackdrop} onClick={() => setOpen(false)} />
          <div className={styles.itemPop} role="menu">
            <button
              type="button"
              role="menuitem"
              className={styles.popItem}
              onClick={() => {
                setOpen(false)
                onTrash()
              }}
            >
              ゴミ箱へ入れる
            </button>
          </div>
        </>
      )}
    </>
  )
}
