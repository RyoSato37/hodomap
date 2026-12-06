// タグの計算（画面やDBに依存しない部分だけ。テストしやすいようにここへ集める）
// 決まりごと：要件定義書 F-06・7章、基本設計書 4章・5章

export type Tag = { id: string; name: string }

/** タグの名前の上限（DBのチェック制約と同じ） */
export const MAX_TAG_NAME = 30
/** 1枚のマップに付けられるタグの数（DBのトリガーと同じ） */
export const MAX_TAGS_PER_MAP = 20
/** 1人が持てるタグの数（DBのトリガーと同じ） */
export const MAX_TAGS = 200

/** 入力された名前を整える。前後の空白を落とし、続いた空白は1つにし、上限で切る。空ならnull */
export const normalizeTagName = (raw: string): string | null => {
  const s = raw.replace(/\s+/g, ' ').trim()
  if (s === '') return null
  return [...s].slice(0, MAX_TAG_NAME).join('')
}

/** 名前の順（あいうえお順）に並べる */
export const sortTags = <T extends { name: string }>(tags: readonly T[]): T[] =>
  [...tags].sort((a, b) => a.name.localeCompare(b.name, 'ja'))

/** 入力中の文字を含む、まだ付けていないタグの候補 */
export const suggestTags = (all: readonly Tag[], attachedIds: ReadonlySet<string>, query: string, limit = 8): Tag[] => {
  const q = query.trim().toLowerCase()
  return sortTags(all.filter((t) => !attachedIds.has(t.id) && (q === '' || t.name.toLowerCase().includes(q)))).slice(0, limit)
}

/** DBのエラーを、画面に出す言葉に変える */
export const tagErrorMessage = (e: unknown): string => {
  const msg = typeof e === 'object' && e !== null && 'message' in e ? String((e as { message: unknown }).message) : ''
  if (msg.includes('LIMIT_MAP_TAGS')) return `1枚のマップに付けられるタグは${MAX_TAGS_PER_MAP}個までです`
  if (msg.includes('LIMIT_TAGS')) return `タグは${MAX_TAGS}個までです。使っていないタグを消してください`
  return 'タグを保存できませんでした。通信を確かめてください'
}

/** 名前を変えられなかったときの言葉 */
export const renameErrorMessage = (e: unknown): string => {
  const code = typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : ''
  if (code === '23505') return '同じ名前のタグがもうあります'
  return '名前を変えられませんでした。通信を確かめてください'
}
