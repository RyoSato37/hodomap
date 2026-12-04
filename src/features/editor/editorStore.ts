// マップ画面の状態（詳細設計書 5章「状態の持ち方」）
// マップを開いたらノードを全部読み込み、画面側で持つ。操作はまずここを変えて、すぐ表示に反映する。
// ノードの追加・編集・保存は、このあとの工程でここに足していく
import { create } from 'zustand'
import { loadMap } from './editorApi'
import type { EditorNode, MapType } from './model'

export type EditorStatus = 'idle' | 'loading' | 'ready' | 'notFound' | 'inTrash' | 'error'

type EditorState = {
  status: EditorStatus
  mapId: string | null
  type: MapType | null
  nodes: EditorNode[]
  /** マップを開く。別のマップを開き直したときに古い結果で上書きしないよう、最後に頼んだmapIdだけを反映する */
  open: (mapId: string) => Promise<void>
  /** 画面を離れたら空にする */
  close: () => void
}

export const useEditorStore = create<EditorState>((set, get) => ({
  status: 'idle',
  mapId: null,
  type: null,
  nodes: [],

  open: async (mapId) => {
    set({ status: 'loading', mapId, type: null, nodes: [] })
    try {
      const result = await loadMap(mapId)
      if (get().mapId !== mapId) return // 読み込み中に別のマップへ移った
      if (result.kind === 'ok') set({ status: 'ready', type: result.type, nodes: result.nodes })
      else set({ status: result.kind })
    } catch {
      if (get().mapId === mapId) set({ status: 'error' })
    }
  },

  close: () => set({ status: 'idle', mapId: null, type: null, nodes: [] }),
}))
