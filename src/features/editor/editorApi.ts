// マップ画面の読み込み（基本設計書 5章「マップ：開く」）
import { db } from '../../lib/supabase'
import { isMapType } from '../maps/listModel'
import type { EditorNode, MapType } from './model'

export type LoadedMap =
  | { kind: 'ok'; mapId: string; type: MapType; nodes: EditorNode[] }
  | { kind: 'notFound' } // ない・他人のもの（RLSで0件になる）・idの形がおかしい
  | { kind: 'inTrash' }

/** マップ1枚と、そのノード全部を読む */
export const loadMap = async (mapId: string): Promise<LoadedMap> => {
  const map = await db().from('maps').select('id, type, deleted_at').eq('id', mapId).maybeSingle()
  if (map.error) {
    // idがuuidの形でないと、DBが「形が違う」エラーを返す（22P02）。これは「見つからない」として扱う
    if (map.error.code === '22P02') return { kind: 'notFound' }
    throw map.error
  }
  if (!map.data || !isMapType(map.data.type)) return { kind: 'notFound' }
  if (map.data.deleted_at) return { kind: 'inTrash' }

  const nodes = await db()
    .from('nodes')
    .select('id, map_id, parent_id, is_root, content, x, y, sort_order')
    .eq('map_id', mapId)
  if (nodes.error) throw nodes.error

  return {
    kind: 'ok',
    mapId,
    type: map.data.type,
    nodes: nodes.data.map((r) => ({
      id: r.id,
      mapId: r.map_id,
      parentId: r.parent_id,
      isRoot: r.is_root,
      content: r.content,
      x: r.x,
      y: r.y,
      sortOrder: r.sort_order,
    })),
  }
}
