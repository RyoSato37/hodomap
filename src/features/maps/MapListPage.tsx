import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { MAP_TYPE_LABEL, MAP_TYPES, type MapType } from '../editor/model'
import {
  arrangeList,
  countByTag,
  createErrorMessage,
  displayTitle,
  formatListDate,
  parseListParams,
  renameTagInList,
  SORT_KEYS,
  SORT_LABEL,
  withListParams,
  type MapListItem,
  type SortKey,
  type ViewMode,
} from './listModel'
import { createMap, fetchMapList } from './mapsApi'
import { TagSideList } from './TagSideList'
import { fetchTags } from '../tags/tagsApi'
import { sortTags, type Tag } from '../tags/tagModel'
import { TypePickerDialog } from './TypePickerDialog'
import styles from './MapListPage.module.css'

const VIEW_KEY = 'hodomap.listView'

/** 前回の見せ方（リスト／カード）を読む。ブラウザの保存領域が使えないときはリスト */
const loadViewMode = (): ViewMode => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'card' ? 'card' : 'list'
  } catch {
    return 'list'
  }
}

const saveViewMode = (mode: ViewMode) => {
  try {
    localStorage.setItem(VIEW_KEY, mode)
  } catch {
    // 保存できなくても困らない（次回リストに戻るだけ）
  }
}

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; items: MapListItem[]; tags: Tag[] }

/** S-03 トップ画面（マップ一覧）。基本設計書 4章 */
export const MapListPage = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const params = useMemo(() => parseListParams(searchParams), [searchParams])

  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [view, setView] = useState<ViewMode>(loadViewMode)
  const [menuOpen, setMenuOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // 数字を1つ増やすと読み直す（「もう一度読み込む」ボタン用）
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let alive = true // 読み込み中に画面を離れたら、結果を捨てる
    Promise.all([fetchMapList(), fetchTags()])
      .then(([items, tags]) => alive && setState({ status: 'ready', items, tags }))
      .catch(() => alive && setState({ status: 'error' }))
    return () => {
      alive = false
    }
  }, [reloadKey])

  const reload = () => {
    setState({ status: 'loading' })
    setReloadKey((k) => k + 1)
  }

  const items = useMemo(
    () => (state.status === 'ready' ? arrangeList(state.items, params) : []),
    [state, params],
  )
  const hasAnyMap = state.status === 'ready' && state.items.length > 0
  const counts = useMemo(() => (state.status === 'ready' ? countByTag(state.items) : new Map<string, number>()), [state])

  const changeParams = (next: Partial<{ sort: SortKey; type: MapType | null; tag: string | null }>) => {
    setSearchParams(withListParams(searchParams, { ...params, ...next }), { replace: true })
  }

  const selectTag = (tag: string | null) => {
    changeParams({ tag })
    setMenuOpen(false) // スマホ：選んだらメニューを閉じて一覧を見せる
  }

  // タグの名前を変えた・消したら、読み直さずに画面の中を合わせる
  const onTagRenamed = (tag: Tag, name: string) => {
    setState((s) =>
      s.status === 'ready'
        ? {
            ...s,
            tags: sortTags(s.tags.map((t) => (t.id === tag.id ? { ...t, name } : t))),
            items: renameTagInList(s.items, tag.name, name),
          }
        : s,
    )
    if (params.tag === tag.name) changeParams({ tag: name })
  }
  const onTagDeleted = (tag: Tag) => {
    setState((s) =>
      s.status === 'ready'
        ? { ...s, tags: s.tags.filter((t) => t.id !== tag.id), items: renameTagInList(s.items, tag.name, null) }
        : s,
    )
    if (params.tag === tag.name) changeParams({ tag: null })
  }

  const changeView = (mode: ViewMode) => {
    setView(mode)
    saveViewMode(mode)
  }

  const openPicker = () => {
    setCreateError(null)
    setPickerOpen(true)
  }

  const create = async (type: MapType) => {
    setCreating(true)
    setCreateError(null)
    try {
      const id = await createMap(type)
      navigate(`/maps/${id}`)
    } catch (e) {
      setCreateError(createErrorMessage(e instanceof Error ? e.message : (e as { message?: string })?.message))
      setCreating(false)
    }
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <button
          type="button"
          className={`${styles.iconButton} ${styles.menuButton}`}
          aria-label="メニューを開く"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          ☰
        </button>
        <span className={styles.appName}>ほどマップ</span>
        <Link to="/settings" className={styles.iconLink} aria-label="設定">
          ⚙
        </Link>
      </header>

      <div className={styles.body}>
        {menuOpen && <div className={styles.backdrop} onClick={() => setMenuOpen(false)} />}
        <nav className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ''}`} aria-label="絞り込みとゴミ箱">
          <TagSideList
            tags={state.status === 'ready' ? state.tags : []}
            counts={counts}
            active={params.tag}
            onSelect={selectTag}
            onRenamed={onTagRenamed}
            onDeleted={onTagDeleted}
          />
          <Link to="/trash" className={styles.sideItem}>
            🗑 ゴミ箱
          </Link>
        </nav>

        <main className={styles.main}>
          {state.status === 'loading' && <p className="sub">読み込んでいます…</p>}

          {state.status === 'error' && (
            <div className={styles.center}>
              <p>マップを読み込めませんでした。通信を確かめてください。</p>
              <button type="button" onClick={reload}>
                もう一度読み込む
              </button>
            </div>
          )}

          {state.status === 'ready' && !hasAnyMap && (
            <div className={styles.center}>
              <p>まだマップがありません</p>
              <button type="button" onClick={openPicker}>
                ＋ 新しく作る
              </button>
            </div>
          )}

          {hasAnyMap && (
            <>
              <div className={styles.toolbar}>
                <button type="button" className={styles.createButton} onClick={openPicker}>
                  ＋ 新しく作る
                </button>
                <div className={styles.controls}>
                  <select
                    aria-label="並べ替え"
                    value={params.sort}
                    onChange={(e) => changeParams({ sort: e.target.value as SortKey })}
                  >
                    {SORT_KEYS.map((key) => (
                      <option key={key} value={key}>
                        {SORT_LABEL[key]}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="型で絞り込み"
                    value={params.type ?? ''}
                    onChange={(e) => changeParams({ type: (e.target.value || null) as MapType | null })}
                  >
                    <option value="">すべての型</option>
                    {MAP_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {MAP_TYPE_LABEL[type]}
                      </option>
                    ))}
                  </select>
                  <div className={styles.viewToggle} role="group" aria-label="見せ方">
                    <button
                      type="button"
                      className={view === 'list' ? styles.toggleOn : styles.toggleOff}
                      aria-pressed={view === 'list'}
                      aria-label="リスト"
                      onClick={() => changeView('list')}
                    >
                      ≡
                    </button>
                    <button
                      type="button"
                      className={view === 'card' ? styles.toggleOn : styles.toggleOff}
                      aria-pressed={view === 'card'}
                      aria-label="カード"
                      onClick={() => changeView('card')}
                    >
                      ▦
                    </button>
                  </div>
                </div>
              </div>

              {params.tag && (
                <p className={styles.filterNote}>
                  タグ「{params.tag}」で絞り込み中
                  <button type="button" className="secondary" onClick={() => selectTag(null)}>
                    解除
                  </button>
                </p>
              )}

              {items.length === 0 ? (
                <p className="sub">
                  {params.tag ? `タグ「${params.tag}」の付いたマップはありません` : 'この型のマップはありません'}
                </p>
              ) : (
                <ul className={view === 'card' ? styles.cards : styles.list}>
                  {items.map((m) => (
                    <li key={m.id}>
                      <Link to={`/maps/${m.id}`} className={view === 'card' ? styles.card : styles.row}>
                        <span className={styles.title}>{displayTitle(m.rootContent)}</span>
                        <span className={styles.meta}>
                          <span>{MAP_TYPE_LABEL[m.type]}</span>
                          {m.tags.map((t) => (
                            <span key={t} className={styles.tag}>
                              {t}
                            </span>
                          ))}
                          <span className={styles.date}>{formatListDate(m.updatedAt)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <button type="button" className={styles.fab} aria-label="新しく作る" onClick={openPicker}>
                ＋
              </button>
            </>
          )}
        </main>
      </div>

      <TypePickerDialog
        open={pickerOpen}
        busy={creating}
        error={createError}
        onPick={(type) => void create(type)}
        onClose={() => setPickerOpen(false)}
      />
    </div>
  )
}
