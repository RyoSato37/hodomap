// トップ画面の左の列（スマホは☰）のタグ一覧（基本設計書 4章 S-03）。
// 押すと絞り込み、「…」から名前の変更と削除。マップへの付け外しはここではしない（マップ画面で行う）
import { useState } from 'react'
import { countTagMaps, deleteTag, renameTag } from '../tags/tagsApi'
import { MAX_TAG_NAME, normalizeTagName, renameErrorMessage, type Tag } from '../tags/tagModel'
import styles from './MapListPage.module.css'

type Props = {
  tags: Tag[]
  /** タグごとの、一覧に出ているマップの枚数 */
  counts: ReadonlyMap<string, number>
  /** 絞り込んでいるタグの名前（nullは「すべて」） */
  active: string | null
  onSelect: (name: string | null) => void
  onRenamed: (tag: Tag, name: string) => void
  onDeleted: (tag: Tag) => void
}

/** 「…」で開いているもの。menu＝選ぶ、confirm＝消す前の確認 */
type Panel = { id: string; kind: 'menu' } | { id: string; kind: 'confirm'; count: number | null } | null

export const TagSideList = ({ tags, counts, active, onSelect, onRenamed, onDeleted }: Props) => {
  const [panel, setPanel] = useState<Panel>(null)
  const [renaming, setRenaming] = useState<{ id: string; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ id: string; message: string } | null>(null)

  const closeAll = () => {
    setPanel(null)
    setError(null)
  }

  const startRename = (tag: Tag) => {
    setPanel(null)
    setError(null)
    setRenaming({ id: tag.id, text: tag.name })
  }

  const saveRename = async (tag: Tag, text: string) => {
    const name = normalizeTagName(text)
    if (name === null || name === tag.name) {
      setRenaming(null)
      return
    }
    setBusy(true)
    try {
      await renameTag(tag.id, name)
      setRenaming(null)
      setError(null)
      onRenamed(tag, name)
    } catch (e) {
      setError({ id: tag.id, message: renameErrorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  const askDelete = async (tag: Tag) => {
    setError(null)
    setPanel({ id: tag.id, kind: 'confirm', count: null })
    try {
      const count = await countTagMaps(tag.id)
      setPanel((p) => (p?.id === tag.id && p.kind === 'confirm' ? { ...p, count } : p))
    } catch {
      // 数えられなくても消すことはできる（確認の文から枚数を省く）
    }
  }

  const remove = async (tag: Tag) => {
    setBusy(true)
    try {
      await deleteTag(tag.id)
      setPanel(null)
      onDeleted(tag)
    } catch {
      setError({ id: tag.id, message: '消せませんでした。通信を確かめてください' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <ul className={styles.sideList}>
      <li>
        <button
          type="button"
          className={`${styles.sideItem} ${active === null ? styles.sideItemActive : ''}`}
          aria-current={active === null ? 'true' : undefined}
          onClick={() => onSelect(null)}
        >
          すべて
        </button>
      </li>

      {tags.map((tag) => {
        const isActive = active === tag.name
        const open = panel?.id === tag.id ? panel : null
        return (
          <li key={tag.id} className={styles.sideRow}>
            {renaming?.id === tag.id ? (
              <input
                className={styles.sideInput}
                value={renaming.text}
                maxLength={MAX_TAG_NAME * 2}
                aria-label={`「${tag.name}」の新しい名前`}
                autoFocus
                disabled={busy}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setRenaming({ id: tag.id, text: e.target.value })}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void saveRename(tag, renaming.text)
                  } else if (e.key === 'Escape') {
                    e.preventDefault()
                    setRenaming(null)
                    setError(null)
                  }
                }}
                onBlur={() => void saveRename(tag, renaming.text)}
              />
            ) : (
              <>
                <button
                  type="button"
                  className={`${styles.sideItem} ${styles.sideTag} ${isActive ? styles.sideItemActive : ''}`}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => onSelect(tag.name)}
                >
                  <span className={styles.sideTagName}>{tag.name}</span>
                  <span className={styles.sideCount}>{counts.get(tag.name) ?? 0}</span>
                </button>
                <button
                  type="button"
                  className={styles.sideMore}
                  aria-label={`タグ「${tag.name}」のメニュー`}
                  aria-expanded={open !== null}
                  onClick={() => (open ? closeAll() : (setError(null), setPanel({ id: tag.id, kind: 'menu' })))}
                >
                  …
                </button>
              </>
            )}

            {open && (
              <>
                <div className={styles.popBackdrop} onClick={closeAll} />
                <div className={styles.pop} role="menu">
                  {open.kind === 'menu' ? (
                    <>
                      <button type="button" role="menuitem" className={styles.popItem} onClick={() => startRename(tag)}>
                        名前を変える
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className={`${styles.popItem} ${styles.popDanger}`}
                        onClick={() => void askDelete(tag)}
                      >
                        消す
                      </button>
                    </>
                  ) : (
                    <>
                      <p className={styles.popText}>
                        タグ「{tag.name}」を消しますか？
                        {open.count !== null && open.count > 0 && <>{open.count}枚のマップから外れます。</>}
                        マップは消えません。
                      </p>
                      <div className={styles.popActions}>
                        <button type="button" className="secondary" disabled={busy} onClick={closeAll}>
                          やめる
                        </button>
                        <button type="button" className={styles.dangerButton} disabled={busy} onClick={() => void remove(tag)}>
                          {busy ? '消しています…' : '消す'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}

            {error?.id === tag.id && (
              <p className={styles.sideError} role="alert">
                {error.message}
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
