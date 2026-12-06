// マップ画面で、そのマップのタグを読み、付け外しする
// 付け外しは先に画面へ反映し（待たせない）、保存に失敗したら元に戻してお知らせを出す
import { useCallback, useEffect, useMemo, useState } from 'react'
import { attachTag, createTag, detachTag, fetchMapTagIds, fetchTags } from './tagsApi'
import { MAX_TAGS_PER_MAP, normalizeTagName, sortTags, tagErrorMessage, type Tag } from './tagModel'

export type MapTags = {
  status: 'loading' | 'ready' | 'error'
  /** 自分のタグ全部（候補に使う） */
  all: Tag[]
  /** このマップに付いているタグ（名前の順） */
  attached: Tag[]
  error: string | null
  /** 入力された名前のタグを付ける。なければ作ってから付ける */
  add: (rawName: string) => Promise<void>
  remove: (tagId: string) => Promise<void>
  reload: () => void
  clearError: () => void
}

export const useMapTags = (mapId: string | undefined): MapTags => {
  const [all, setAll] = useState<Tag[]>([])
  const [attachedIds, setAttachedIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loadCount, setLoadCount] = useState(0)
  // どの読み込みが終わったか（別のマップに移ったり読み直したりしたら、終わるまでは「読み込み中」になる）
  const key = `${mapId}:${loadCount}`
  const [settled, setSettled] = useState<{ key: string; ok: boolean } | null>(null)
  const status: MapTags['status'] = settled?.key !== key ? 'loading' : settled.ok ? 'ready' : 'error'

  useEffect(() => {
    if (!mapId) return
    let alive = true
    Promise.all([fetchTags(), fetchMapTagIds(mapId)])
      .then(([tags, ids]) => {
        if (!alive) return
        setAll(tags)
        setAttachedIds(ids)
        setSettled({ key, ok: true })
      })
      .catch(() => alive && setSettled({ key, ok: false }))
    return () => {
      alive = false
    }
  }, [mapId, key])

  const attached = useMemo(() => sortTags(all.filter((t) => attachedIds.includes(t.id))), [all, attachedIds])

  const add = useCallback(
    async (rawName: string) => {
      if (!mapId) return
      const name = normalizeTagName(rawName)
      if (!name) return
      setError(null)
      const existing = all.find((t) => t.name === name)
      if (existing && attachedIds.includes(existing.id)) return // もう付いている
      if (attachedIds.length >= MAX_TAGS_PER_MAP) {
        setError(`1枚のマップに付けられるタグは${MAX_TAGS_PER_MAP}個までです`)
        return
      }
      try {
        const tag = existing ?? (await createTag(name))
        if (!existing) setAll((prev) => (prev.some((t) => t.id === tag.id) ? prev : sortTags([...prev, tag])))
        setAttachedIds((prev) => (prev.includes(tag.id) ? prev : [...prev, tag.id]))
        try {
          await attachTag(mapId, tag.id)
        } catch (e) {
          setAttachedIds((prev) => prev.filter((id) => id !== tag.id))
          throw e
        }
      } catch (e) {
        setError(tagErrorMessage(e))
      }
    },
    [mapId, all, attachedIds],
  )

  const remove = useCallback(
    async (tagId: string) => {
      if (!mapId) return
      setError(null)
      setAttachedIds((prev) => prev.filter((id) => id !== tagId))
      try {
        await detachTag(mapId, tagId)
      } catch (e) {
        setAttachedIds((prev) => (prev.includes(tagId) ? prev : [...prev, tagId]))
        setError(tagErrorMessage(e))
      }
    },
    [mapId],
  )

  return {
    status,
    all,
    attached,
    error,
    add,
    remove,
    reload: () => setLoadCount((n) => n + 1),
    clearError: () => setError(null),
  }
}
