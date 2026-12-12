import { useEffect, useRef } from 'react'
import { MAP_TYPE_GUIDE, MAP_TYPE_LABEL, MAP_TYPE_PICK_ORDER, type MapType } from '../editor/model'
import styles from './MapListPage.module.css'

type Props = {
  open: boolean
  busy: boolean
  error: string | null
  onPick: (type: MapType) => void
  onClose: () => void
}

/** 型を選んで新しく作るダイアログ（要件定義書 F-04）。どの型をいつ使うかを一緒に出す */
export const TypePickerDialog = ({ open, busy, error, onPick, onClose }: Props) => {
  const ref = useRef<HTMLDialogElement>(null)

  // ブラウザ標準のdialogを使う（Escで閉じる・後ろを触れなくする、をブラウザに任せる）
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="type-picker-title"
      onCancel={(e) => {
        e.preventDefault() // 作成中にEscで閉じないように、閉じるかどうかはonCloseで決める
        if (!busy) onClose()
      }}
    >
      <h2 id="type-picker-title" className={styles.dialogTitle}>
        何をしたいですか？
      </h2>
      <p className="sub">作ったあとで形は変えられません。</p>

      <ul className={styles.typeList}>
        {MAP_TYPE_PICK_ORDER.map((type) => (
          <li key={type}>
            <button type="button" className={styles.typeOption} disabled={busy} onClick={() => onPick(type)}>
              <span className={styles.typeName}>{MAP_TYPE_GUIDE[type].want}</span>
              <span className={styles.typeExample}>{MAP_TYPE_LABEL[type]}</span>
              <span className={styles.typeWhen}>{MAP_TYPE_GUIDE[type].how}</span>
              <span className={styles.typeExample}>{MAP_TYPE_GUIDE[type].example}</span>
            </button>
          </li>
        ))}
      </ul>

      {busy && <p className="sub">作っています…</p>}
      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.dialogActions}>
        <button type="button" className="secondary" disabled={busy} onClick={onClose}>
          やめる
        </button>
      </div>
    </dialog>
  )
}
