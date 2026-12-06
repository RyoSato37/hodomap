// マップ画面のタグの付け外し（基本設計書 4章 S-04）。PCは画面上部、スマホは⋯メニューの中に置く
import { useMemo, useRef, useState } from 'react'
import { MAX_TAG_NAME, normalizeTagName, suggestTags } from './tagModel'
import type { MapTags } from './useMapTags'
import styles from './Tags.module.css'

export const TagBar = ({ tags, className }: { tags: MapTags; className?: string }) => {
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const attachedIds = useMemo(() => new Set(tags.attached.map((t) => t.id)), [tags.attached])
  const suggestions = useMemo(() => suggestTags(tags.all, attachedIds, text), [tags.all, attachedIds, text])
  const name = normalizeTagName(text)
  // 入力した名前のタグがまだなければ「新しく作る」を出す
  const isNew = name !== null && !tags.all.some((t) => t.name === name)

  const close = () => {
    setAdding(false)
    setText('')
  }

  const submit = async (value: string) => {
    await tags.add(value)
    setText('')
    inputRef.current?.focus()
  }

  if (tags.status === 'loading') return <div className={`${styles.bar} ${className ?? ''}`}>タグを読み込んでいます…</div>
  if (tags.status === 'error')
    return (
      <div className={`${styles.bar} ${className ?? ''}`}>
        タグを読み込めませんでした
        <button type="button" className="secondary" onClick={tags.reload}>
          もう一度
        </button>
      </div>
    )

  return (
    <div className={`${styles.bar} ${className ?? ''}`}>
      <span className={styles.label}>タグ：</span>
      {tags.attached.map((t) => (
        <span key={t.id} className={styles.chip}>
          {t.name}
          <button type="button" className={styles.chipRemove} aria-label={`タグ「${t.name}」を外す`} onClick={() => void tags.remove(t.id)}>
            ×
          </button>
        </span>
      ))}

      {adding ? (
        <span className={styles.addWrap}>
          <input
            ref={inputRef}
            className={styles.input}
            value={text}
            maxLength={MAX_TAG_NAME * 2}
            placeholder="タグの名前"
            aria-label="付けるタグの名前"
            autoFocus
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return // 変換中のEnterは確定に使う
              if (e.key === 'Enter') {
                e.preventDefault()
                void submit(text)
              } else if (e.key === 'Escape') {
                e.preventDefault()
                close()
              }
            }}
            onBlur={() => {
              if (text.trim() === '') close()
            }}
          />
          {(suggestions.length > 0 || isNew) && (
            <span className={styles.suggest} role="listbox" aria-label="タグの候補">
              {suggestions.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  className={styles.suggestItem}
                  // 押したときに入力欄のフォーカスが外れて閉じないようにする
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void submit(t.name)}
                >
                  {t.name}
                </button>
              ))}
              {isNew && (
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  className={styles.suggestItem}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void submit(text)}
                >
                  「{name}」を新しく作る
                </button>
              )}
            </span>
          )}
        </span>
      ) : (
        <button type="button" className={styles.addButton} aria-label="タグを付ける" onClick={() => setAdding(true)}>
          ＋
        </button>
      )}

      {tags.error && (
        <span className={styles.error} role="alert">
          {tags.error}
        </span>
      )}
    </div>
  )
}
