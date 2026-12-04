import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** .env.local にURLとanonキーが書かれているか（書かれていなければ設定の案内画面を出す） */
export const isSupabaseConfigured =
  !!url && !!anonKey && !url.includes('xxxxxxxx') && anonKey !== 'your-anon-key'

export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(url!, anonKey!)
  : null

/** 設定済みが前提の場所で使う */
export const db = (): SupabaseClient<Database> => {
  if (!supabase) throw new Error('Supabaseが設定されていません（.env.local を確認してください）')
  return supabase
}
