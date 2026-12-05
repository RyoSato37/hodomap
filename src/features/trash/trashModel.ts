// ゴミ箱画面（S-05）の、画面に依存しない計算
import type { MapType } from '../editor/model'

/** ゴミ箱に入れてから完全に削除されるまでの日数（DBの定期処理と同じ：詳細設計書 6章） */
export const TRASH_DAYS = 30

export type TrashItem = {
  id: string
  type: MapType
  rootContent: string
  deletedAt: string
}

const DAY_MS = 24 * 60 * 60 * 1000

/** 完全に削除されるまでの残り日数（切り上げ。0なら今日中） */
export const daysLeft = (deletedAt: string, now: Date = new Date()): number => {
  const purgeAt = new Date(deletedAt).getTime() + TRASH_DAYS * DAY_MS
  return Math.max(0, Math.ceil((purgeAt - now.getTime()) / DAY_MS))
}

/** 「あと12日で完全に削除」。毎日の削除は日本時間の深夜3時なので、残り0日は「まもなく」と出す */
export const daysLeftLabel = (deletedAt: string, now: Date = new Date()): string => {
  const d = daysLeft(deletedAt, now)
  return d === 0 ? 'まもなく完全に削除' : `あと${d}日で完全に削除`
}

/** 新しく消したものが上 */
export const sortTrash = (items: readonly TrashItem[]): TrashItem[] =>
  [...items].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
