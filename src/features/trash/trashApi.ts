// ゴミ箱のSupabaseの読み書き（基本設計書 5章 データアクセス一覧）
import { db } from '../../lib/supabase'
import { isMapType } from '../maps/listModel'
import type { TrashItem } from './trashModel'

/** ゴミ箱に入っているマップを、真ん中の文字付きで読む（RLSで自分のものだけ） */
export const fetchTrash = async (): Promise<TrashItem[]> => {
  const { data, error } = await db()
    .from('map_list')
    .select('id, type, root_content, deleted_at')
    .not('deleted_at', 'is', null)
  if (error) throw error
  const items: TrashItem[] = []
  for (const row of data) {
    if (!row.id || !row.deleted_at || !isMapType(row.type)) continue
    items.push({ id: row.id, type: row.type, rootContent: row.root_content ?? '', deletedAt: row.deleted_at })
  }
  return items
}

/** マップをゴミ箱へ入れる（消した日時を入れる） */
export const moveToTrash = async (mapId: string): Promise<void> => {
  const { error } = await db().from('maps').update({ deleted_at: new Date().toISOString() }).eq('id', mapId)
  if (error) throw error
}

/** ゴミ箱から戻す */
export const restoreFromTrash = async (mapId: string): Promise<void> => {
  const { error } = await db().from('maps').update({ deleted_at: null }).eq('id', mapId)
  if (error) throw error
}

/** 完全に削除する（ノードとタグのつなぎは連鎖で消える） */
export const purgeMap = async (mapId: string): Promise<void> => {
  const { error } = await db().from('maps').delete().eq('id', mapId)
  if (error) throw error
}
