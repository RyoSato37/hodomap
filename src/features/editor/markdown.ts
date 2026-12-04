// Markdown書き出し（詳細設計書 7章）
import { childrenMap, sanitize } from './tree'
import { MAP_TYPE_LABEL, titleOf, type EditorNode, type MapType } from './model'

const INDENT = '    '

const item = (content: string, depth: number): string => {
  const pad = INDENT.repeat(depth)
  const lines = content.trim() === '' ? ['（空）'] : content.trim().split(/\r?\n/)
  // 2行目以降は、箇条書きの続きとして字下げする
  return [`${pad}- ${lines[0]}`, ...lines.slice(1).map((l) => `${pad}  ${l}`)].join('\n')
}

export const exportMarkdown = (
  type: MapType,
  tags: readonly string[],
  rawNodes: readonly EditorNode[],
): string => {
  const nodes = sanitize(rawNodes)
  const kids = childrenMap(nodes)
  const root = nodes.find((n) => n.isRoot)

  const out: string[] = []
  const walk = (id: string, depth: number) => {
    for (const c of kids.get(id) ?? []) {
      out.push(item(c.content, depth))
      walk(c.id, depth + 1)
    }
  }

  out.push(`# ${titleOf(root?.content).split(/\r?\n/)[0]}`)
  out.push(tags.length > 0 ? `型：${MAP_TYPE_LABEL[type]}　タグ：${tags.join(', ')}` : `型：${MAP_TYPE_LABEL[type]}`)

  const body: string[] = []
  if (root) {
    const before = out.length
    walk(root.id, 0)
    body.push(...out.splice(before))
  }
  if (body.length) out.push('', ...body)

  // 浮いたノード（親なし・真ん中でない）。位置の順に並べる
  const floating = (kids.get(null) ?? [])
    .filter((n) => !n.isRoot)
    .sort((a, b) => (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0))
  if (floating.length) {
    out.push('', '## つながっていないノード')
    for (const f of floating) {
      out.push(item(f.content, 0))
      walk(f.id, 1)
    }
  }
  return out.join('\n') + '\n'
}
