import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MAP_TYPE_LABEL } from '../editor/model'
import { displayTitle } from '../maps/listModel'
import { fetchTrash, purgeMap, restoreFromTrash } from './trashApi'
import { daysLeftLabel, sortTrash, TRASH_DAYS, type TrashItem } from './trashModel'
import styles from './TrashPage.module.css'

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; items: TrashItem[] }

/** S-05 ゴミ箱画面。基本設計書 4章 */
export const TrashPage = () => {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<TrashItem | null>(null)

  useEffect(() => {
    let alive = true
    fetchTrash()
      .then((items) => alive && setState({ status: 'ready', items: sortTrash(items) }))
      .catch(() => alive && setState({ status: 'error' }))
    return () => {
      alive = false
    }
  }, [reloadKey])

  const removeFromList = (id: string) =>
    setState((s) => (s.status === 'ready' ? { ...s, items: s.items.filter((i) => i.id !== id) } : s))

  const restore = async (item: TrashItem) => {
    setBusyId(item.id)
    setMessage(null)
    try {
      await restoreFromTrash(item.id)
      removeFromList(item.id)
      setMessage(`「${displayTitle(item.rootContent)}」を一覧に戻しました`)
    } catch {
      setMessage('戻せませんでした。通信を確かめて、もう一度試してください')
    } finally {
      setBusyId(null)
    }
  }

  const purge = async (item: TrashItem) => {
    setConfirming(null)
    setBusyId(item.id)
    setMessage(null)
    try {
      await purgeMap(item.id)
      removeFromList(item.id)
      setMessage(`「${displayTitle(item.rootContent)}」を完全に削除しました`)
    } catch {
      setMessage('削除できませんでした。通信を確かめて、もう一度試してください')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <main className="page">
      <Link to="/maps">← 一覧</Link>
      <h1 className={styles.title}>ゴミ箱</h1>
      <p className="sub">ゴミ箱に入れたマップは、{TRASH_DAYS}日たつと自動で完全に削除されます。</p>

      {message && (
        <p className={styles.message} role="status">
          {message}
        </p>
      )}

      {state.status === 'loading' && <p className="sub">読み込んでいます…</p>}

      {state.status === 'error' && (
        <div className={styles.center}>
          <p>ゴミ箱を読み込めませんでした。通信を確かめてください。</p>
          <button
            type="button"
            onClick={() => {
              setState({ status: 'loading' })
              setReloadKey((k) => k + 1)
            }}
          >
            もう一度読み込む
          </button>
        </div>
      )}

      {state.status === 'ready' && state.items.length === 0 && <p className={styles.center}>ゴミ箱は空です</p>}

      {state.status === 'ready' && state.items.length > 0 && (
        <ul className={styles.list}>
          {state.items.map((item) => (
            <li key={item.id} className={styles.row}>
              <div className={styles.info}>
                <span className={styles.name}>{displayTitle(item.rootContent)}</span>
                <span className={styles.meta}>
                  {MAP_TYPE_LABEL[item.type]}・{daysLeftLabel(item.deletedAt)}
                </span>
              </div>
              <div className={styles.actions}>
                <button type="button" className="secondary" disabled={busyId !== null} onClick={() => void restore(item)}>
                  戻す
                </button>
                <button
                  type="button"
                  className={`secondary ${styles.danger}`}
                  disabled={busyId !== null}
                  onClick={() => setConfirming(item)}
                >
                  完全に削除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmPurgeDialog item={confirming} onCancel={() => setConfirming(null)} onConfirm={(item) => void purge(item)} />
    </main>
  )
}

/** 完全に削除する前の確認。元に戻せないことをはっきり伝える */
const ConfirmPurgeDialog = ({
  item,
  onCancel,
  onConfirm,
}: {
  item: TrashItem | null
  onCancel: () => void
  onConfirm: (item: TrashItem) => void
}) => {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (item && !el.open) el.showModal()
    if (!item && el.open) el.close()
  }, [item])

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="purge-title"
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
    >
      <h2 id="purge-title" className={styles.dialogTitle}>
        完全に削除しますか？
      </h2>
      <p>「{item ? displayTitle(item.rootContent) : ''}」を完全に削除します。この操作は元に戻せません。</p>
      <div className={styles.dialogActions}>
        <button type="button" className="secondary" onClick={onCancel}>
          やめる
        </button>
        <button type="button" className={styles.dangerFilled} onClick={() => item && onConfirm(item)}>
          完全に削除
        </button>
      </div>
    </dialog>
  )
}
