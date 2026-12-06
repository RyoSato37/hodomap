// タグのSupabaseの読み書き（基本設計書 5章 データアクセス一覧）。RLSで自分のタグだけを扱える
import { db } from '../../lib/supabase'
import { sortTags, type Tag } from './tagModel'

/** 同じ組み合わせ・同じ名前がすでにある（重複禁止の制約）エラー */
const UNIQUE_VIOLATION = '23505'

/** 自分のタグを全部読む（名前の順） */
export const fetchTags = async (): Promise<Tag[]> => {
  const { data, error } = await db().from('tags').select('id, name')
  if (error) throw error
  return sortTags(data)
}

/** マップに付いているタグのidを読む */
export const fetchMapTagIds = async (mapId: string): Promise<string[]> => {
  const { data, error } = await db().from('map_tags').select('tag_id').eq('map_id', mapId)
  if (error) throw error
  return data.map((r) => r.tag_id)
}

/** タグを作る。同じ名前がもうあれば（別の端末で作った直後など）、そのタグを返す */
export const createTag = async (name: string): Promise<Tag> => {
  const created = await db().from('tags').insert({ name }).select('id, name').single()
  if (!created.error) return created.data
  if (created.error.code !== UNIQUE_VIOLATION) throw created.error
  const existing = await db().from('tags').select('id, name').eq('name', name).single()
  if (existing.error) throw existing.error
  return existing.data
}

/** マップにタグを付ける。もう付いていれば何もしない（マップの更新日時は変わらない） */
export const attachTag = async (mapId: string, tagId: string): Promise<void> => {
  const { error } = await db().from('map_tags').insert({ map_id: mapId, tag_id: tagId })
  if (error && error.code !== UNIQUE_VIOLATION) throw error
}

/** マップからタグを外す（タグそのものは残る） */
export const detachTag = async (mapId: string, tagId: string): Promise<void> => {
  const { error } = await db().from('map_tags').delete().eq('map_id', mapId).eq('tag_id', tagId)
  if (error) throw error
}

/** タグの名前を変える。同じ名前がもうあればエラー（23505） */
export const renameTag = async (tagId: string, name: string): Promise<void> => {
  const { error } = await db().from('tags').update({ name }).eq('id', tagId)
  if (error) throw error
}

/** タグを消す。マップとのつなぎは連鎖で消える（マップは消えない） */
export const deleteTag = async (tagId: string): Promise<void> => {
  const { error } = await db().from('tags').delete().eq('id', tagId)
  if (error) throw error
}

/** そのタグが付いているマップの数（ゴミ箱のマップも含む。消す前の確認に使う） */
export const countTagMaps = async (tagId: string): Promise<number> => {
  const { count, error } = await db().from('map_tags').select('map_id', { count: 'exact', head: true }).eq('tag_id', tagId)
  if (error) throw error
  return count ?? 0
}
