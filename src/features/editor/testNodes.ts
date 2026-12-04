// テスト用にノードを手早く作るための関数
import type { EditorNode } from './model'

export const node = (id: string, parentId: string | null, extra: Partial<EditorNode> = {}): EditorNode => ({
  id,
  mapId: 'm1',
  parentId,
  isRoot: false,
  content: id,
  x: null,
  y: null,
  sortOrder: 0,
  ...extra,
})

export const root = (id = 'root', extra: Partial<EditorNode> = {}): EditorNode =>
  node(id, null, { isRoot: true, ...extra })
