// トップ画面のSupabaseの読み書き（基本設計書 5章 データアクセス一覧）
import { db } from '../../lib/supabase'
import type { MapType } from '../editor/model'
import { isMapType, type MapListItem } from './listModel'

/** ゴミ箱に入っていないマップを、真ん中の文字とタグ付きで読む。RLSで自分のものだけが返る */
export const fetchMapList = async (): Promise<MapListItem[]> => {
  const [maps, links] = await Promise.all([
    db().from('map_list').select('id, type, root_content, created_at, updated_at').is('deleted_at', null),
    db().from('map_tags').select('map_id, tags(name)'),
  ])
  if (maps.error) throw maps.error
  if (links.error) throw links.error

  const tagsByMap = new Map<string, string[]>()
  for (const link of links.data) {
    const name = link.tags?.name
    if (!name) continue
    const list = tagsByMap.get(link.map_id) ?? []
    list.push(name)
    tagsByMap.set(link.map_id, list)
  }

  const items: MapListItem[] = []
  for (const row of maps.data) {
    // ビューの列は型の上ではnullになりうるので、そろっている行だけ使う
    if (!row.id || !row.created_at || !row.updated_at || !isMapType(row.type)) continue
    items.push({
      id: row.id,
      type: row.type,
      rootContent: row.root_content ?? '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      tags: (tagsByMap.get(row.id) ?? []).sort((a, b) => a.localeCompare(b, 'ja')),
    })
  }
  return items
}

/** マップを新しく作る。mapsと最初のノードをDBの関数1回でまとめて作り、新しいマップのidを返す */
export const createMap = async (type: MapType): Promise<string> => {
  const { data, error } = await db().rpc('create_map', { p_type: type })
  if (error) throw error
  return data
}
