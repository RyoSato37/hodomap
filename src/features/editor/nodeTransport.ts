// 保存の仕組み（SaveQueue）が使う、Supabaseへの実際の送り先
import { db } from '../../lib/supabase'
import type { Transport } from './saveQueue'

export const supabaseTransport: Transport = {
  upsert: async (rows) => {
    const { error } = await db().from('nodes').upsert(rows)
    if (error) throw new Error(error.message)
  },
  remove: async (ids) => {
    const { error } = await db().from('nodes').delete().in('id', ids)
    if (error) throw new Error(error.message)
  },
}
