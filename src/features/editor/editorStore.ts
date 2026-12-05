// マップ画面の状態（詳細設計書 5章「状態の持ち方」「保存の流れ」）
// マップを開いたらノードを全部読み込み、画面側で持つ。
// 操作はまずここを変えて、すぐ表示に反映する。保存は後ろでSaveQueueが1本ずつ送る（待たせない）
import { create } from 'zustand'
import { loadMap } from './editorApi'
import type { EditorNode, MapType } from './model'
import { supabaseTransport } from './nodeTransport'
import type { Point } from './layout'
import { addChild, addSiblingBelow, moveBranch, removeBranch, resetLayout, setContent, type OpResult } from './operations'
import { SaveQueue, toRow, type SaveStatus } from './saveQueue'

export type EditorStatus = 'idle' | 'loading' | 'ready' | 'notFound' | 'inTrash' | 'error'

type EditorState = {
  status: EditorStatus
  mapId: string | null
  type: MapType | null
  nodes: EditorNode[]
  selectedId: string | null
  editingId: string | null
  saveStatus: SaveStatus

  open: (mapId: string) => Promise<void>
  /** 画面を離れるとき。保存待ちがあれば送ってから空にする */
  close: () => void
  /** 保存待ちをすぐ送る（タブが隠れたとき） */
  flush: () => void

  select: (id: string | null) => void
  startEdit: (id: string) => void
  /** 編集を終える。新しく足したノードが空のまま終わったら、そのノードは消す */
  finishEdit: (id: string, text: string | null) => void
  addChild: (parentId: string) => void
  addSiblingBelow: (id: string) => void
  remove: (id: string) => void
  /** ドラッグで枝ごと動かす。from＝始めた位置、to＝離した位置 */
  move: (id: string, from: Point, to: Point) => void
  /** 手で動かした位置を消して、自動配置に戻す */
  resetLayout: () => void
}

// 保存の仕組みは画面の表示と関係ないので、zustandの状態の外に持つ
let queue: SaveQueue | null = null
// 足したばかりでまだ文字を入れていないノード（空のまま編集を終えたら消す）
let freshId: string | null = null

const newId = () => crypto.randomUUID()

export const useEditorStore = create<EditorState>((set, get) => {
  /** 計算結果を画面に反映し、保存待ちに積む */
  const apply = (r: OpResult, extra: Partial<EditorState> = {}) => {
    set({ nodes: r.nodes, ...extra })
    for (const n of r.changed) queue?.upsert(toRow(n))
    for (const id of r.removedIds) queue?.remove(id)
  }

  return {
    status: 'idle',
    mapId: null,
    type: null,
    nodes: [],
    selectedId: null,
    editingId: null,
    saveStatus: { kind: 'idle' },

    open: async (mapId) => {
      queue?.dispose()
      queue = new SaveQueue(supabaseTransport, {
        onStatus: (s) => {
          if (get().mapId === mapId) set({ saveStatus: s })
        },
      })
      freshId = null
      set({ status: 'loading', mapId, type: null, nodes: [], selectedId: null, editingId: null, saveStatus: { kind: 'idle' } })
      try {
        const result = await loadMap(mapId)
        if (get().mapId !== mapId) return // 読み込み中に別のマップへ移った
        if (result.kind === 'ok') set({ status: 'ready', type: result.type, nodes: result.nodes })
        else set({ status: result.kind })
      } catch {
        if (get().mapId === mapId) set({ status: 'error' })
      }
    },

    close: () => {
      const q = queue
      queue = null
      // 画面を離れても、保存待ちは最後まで送り切る
      if (q) void q.flush().finally(() => q.dispose())
      freshId = null
      set({ status: 'idle', mapId: null, type: null, nodes: [], selectedId: null, editingId: null, saveStatus: { kind: 'idle' } })
    },

    flush: () => {
      void queue?.flush()
    },

    select: (id) => {
      if (get().selectedId !== id) set({ selectedId: id })
    },

    startEdit: (id) => set({ selectedId: id, editingId: id }),

    finishEdit: (id, text) => {
      const { nodes, editingId } = get()
      if (editingId !== id) return
      const wasFresh = freshId === id
      freshId = null
      const content = text ?? nodes.find((n) => n.id === id)?.content ?? ''
      // 足したばかりのノードが空のまま（またはEscで）終わったら、なかったことにする
      if (wasFresh && content.trim() === '') {
        const r = removeBranch(nodes, id)
        if (r) return apply(r, { editingId: null, selectedId: r.nextSelectedId })
      }
      const r = text === null ? null : setContent(nodes, id, text)
      if (r) apply(r, { editingId: null })
      else set({ editingId: null })
    },

    addChild: (parentId) => {
      const id = newId()
      const r = addChild(get().nodes, parentId, id)
      if (!r) return
      freshId = id
      apply(r, { selectedId: id, editingId: id })
    },

    addSiblingBelow: (targetId) => {
      const id = newId()
      const r = addSiblingBelow(get().nodes, targetId, id)
      if (!r) return
      freshId = id
      apply(r, { selectedId: id, editingId: id })
    },

    remove: (id) => {
      const r = removeBranch(get().nodes, id)
      if (!r) return
      if (freshId && r.removedIds.includes(freshId)) freshId = null
      apply(r, { selectedId: r.nextSelectedId, editingId: null })
    },

    move: (id, from, to) => {
      const r = moveBranch(get().nodes, id, from, to)
      if (r) apply(r)
    },

    resetLayout: () => {
      const r = resetLayout(get().nodes)
      if (r) apply(r)
    },
  }
})
