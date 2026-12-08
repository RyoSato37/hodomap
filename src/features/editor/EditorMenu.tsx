import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TagBar } from '../tags/TagBar'
import type { MapTags } from '../tags/useMapTags'
import { saveShowGuide } from '../settings/settingsApi'
import { moveToTrash } from '../trash/trashApi'
import { useEditorStore } from './editorStore'
import { exportMarkdown, markdownFileName } from './markdown'
import styles from './MapEditor.module.css'

/**
 * マップ画面の右上の⋯メニュー（基本設計書 4章）。
 * タグ（スマホだけ。PCは画面上部）、Markdownで書き出す（コピー・保存）、
 * 空のノードの問いかけのオン・オフ（設定画面と同じ設定。2026-12-08）、ゴミ箱へ入れる
 */
export const EditorMenu = ({
  mapId,
  tags,
  guide,
  onGuideChange,
}: {
  mapId: string
  tags: MapTags
  /** 空のノードに問いかけを出しているか */
  guide: boolean
  /** 見た目をすぐ切り替える。nullで設定の値に戻す */
  onGuideChange: (on: boolean | null) => void
}) => {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  /** 今の画面の内容から、Markdownを作る（基本設計書 7章。主な使い道はAIに貼って相談する） */
  const buildMarkdown = () => {
    const { type, nodes } = useEditorStore.getState()
    if (!type) return null
    return exportMarkdown(type, tags.attached.map((t) => t.name), nodes)
  }

  const copyMarkdown = async () => {
    const md = buildMarkdown()
    if (md === null) return
    setError(null)
    try {
      await navigator.clipboard.writeText(md)
      setNotice('コピーしました。AIやメモに貼り付けられます')
    } catch {
      setError('コピーできませんでした。「.mdファイルで保存」を使ってください')
    }
  }

  const saveMarkdown = () => {
    const md = buildMarkdown()
    if (md === null) return
    const root = useEditorStore.getState().nodes.find((n) => n.isRoot)
    const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = markdownFileName(root?.content ?? '')
    a.click()
    // ダウンロードが始まってから片づける
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNotice(null)
  }

  // Escで閉じる
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const [guideBusy, setGuideBusy] = useState(false)
  /** 問いかけのオン・オフ。先に見た目を変えて、保存に失敗したら戻す */
  const toggleGuide = async (on: boolean) => {
    onGuideChange(on)
    setGuideBusy(true)
    setError(null)
    try {
      await saveShowGuide(on)
    } catch {
      onGuideChange(null)
      setError('問いかけの設定を保存できませんでした')
    } finally {
      setGuideBusy(false)
    }
  }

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
        onClick={() => {
          setNotice(null)
          setError(null)
          setOpen((v) => !v)
        }}
      >
        ⋯
      </button>
      {open && (
        <>
          <div className={styles.menuBackdrop} onClick={() => setOpen(false)} />
          <div className={styles.menu} role="menu">
            <div className={styles.menuTags}>
              <TagBar tags={tags} />
            </div>
            <button type="button" role="menuitem" className={styles.menuItem} onClick={() => void copyMarkdown()}>
              Markdownをコピー
            </button>
            <button type="button" role="menuitem" className={styles.menuItem} onClick={saveMarkdown}>
              .mdファイルで保存
            </button>
            {notice && <p className={styles.menuNote}>{notice}</p>}
            <hr className={styles.menuDivider} />
            <label className={styles.menuCheck}>
              <input
                type="checkbox"
                checked={guide}
                disabled={guideBusy}
                onChange={(e) => void toggleGuide(e.target.checked)}
              />
              空のノードに問いかけを出す
            </label>
            <p className={styles.menuNote}>ほかのマップにも効きます（設定画面と同じ）</p>
            <hr className={styles.menuDivider} />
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
