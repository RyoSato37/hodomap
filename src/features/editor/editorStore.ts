// マップ画面の状態（詳細設計書 5章「状態の持ち方」「保存の流れ」）
// マップを開いたらノードを全部読み込み、画面側で持つ。
// 操作はまずここを変えて、すぐ表示に反映する。保存は後ろでSaveQueueが1本ずつ送る（待たせない）
import { create } from 'zustand'
import { loadMap } from './editorApi'
import type { EditorNode, MapType } from './model'
import { supabaseTransport } from './nodeTransport'
import { applySnapshot, entryFrom, History, mergeEntries, type HistoryEntry, type Snapshot } from './history'
import type { Point } from './layout'
import {
  addChild,
  addFloating,
  addSiblingBelow,
  detachBranch,
  moveBranch,
  reconnectBranch,
  removeBranch,
  reorderSibling,
  resetLayout,
  setContent,
  type OpResult,
} from './operations'
import { canConnect } from './tree'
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
  canUndo: boolean
  canRedo: boolean
  /** つなぎ直す途中のノード（次に選んだノードが新しい親になる） */
  connectingId: string | null
  /** 画面の上に短く出す知らせ（つなげなかった理由など） */
  notice: string | null

  open: (mapId: string) => Promise<void>
  /** 画面を離れるとき。保存待ちがあれば送ってから空にする */
  close: () => void
  /** 保存待ちをすぐ送る（タブが隠れたとき・ゴミ箱へ入れる前） */
  flush: () => Promise<void>

  select: (id: string | null) => void
  startEdit: (id: string) => void
  /** 編集を終える。新しく足したノードが空のまま終わったら、そのノードは消す */
  finishEdit: (id: string, text: string | null) => void
  addChild: (parentId: string) => void
  addSiblingBelow: (id: string) => void
  remove: (id: string) => void
  /** ドラッグで枝ごと動かす。from＝始めた位置、to＝離した位置 */
  move: (id: string, from: Point, to: Point) => void
  /** ドラッグで兄弟の順番を入れ替える。index＝自分を除いた兄弟の中で何番目に入るか */
  reorder: (id: string, index: number) => void
  /** 手で動かした位置を消して、自動配置に戻す */
  resetLayout: () => void
  /** 線を切る。at＝今画面に出ている位置（浮いたノードはそこに残る） */
  detach: (id: string, at: Point) => void
  /** つなぎ直すを始める。次に選んだノードが新しい親になる */
  startConnect: (id: string) => void
  cancelConnect: () => void
  /** つなぎ直す相手を選んだ。つなげないときは知らせを出して、選び直せるようにする */
  connectTo: (parentId: string) => void
  /** どこにもつながらない浮いたノードを at に足して、すぐ文字を入れられるようにする */
  addFloating: (at: Point) => void
  clearNotice: () => void
  undo: () => void
  redo: () => void
}

// 保存の仕組みは画面の表示と関係ないので、zustandの状態の外に持つ
let queue: SaveQueue | null = null
// 足したばかりでまだ文字を入れていないノード（空のまま編集を終えたら消す）
let freshId: string | null = null
// 足したときの記録。文字を入れ終えたら「足して文字を入れた」1回の操作として履歴に積む
let freshEntry: HistoryEntry | null = null
// 元に戻す・やり直すの履歴（マップを閉じたら消える）
const history = new History()

const newId = () => crypto.randomUUID()

export const useEditorStore = create<EditorState>((set, get) => {
  /**
   * 計算結果を画面に反映し、保存待ちに積む。
   * record：'push'なら履歴に積む、'none'なら積まない（元に戻す自体や、足したばかりのノードの途中経過）
   */
  const apply = (r: OpResult, extra: Partial<EditorState> = {}, record: 'push' | 'none' = 'push') => {
    if (record === 'push') {
      const entry = entryFrom(get().nodes, r)
      if (entry) history.push(entry)
    }
    set({ nodes: r.nodes, canUndo: history.canUndo, canRedo: history.canRedo, ...extra })
    for (const n of r.changed) queue?.upsert(toRow(n))
    for (const id of r.removedIds) queue?.remove(id)
  }

  /** 足したばかりのノードを用意する（履歴にはまだ積まない） */
  const applyFresh = (r: OpResult, id: string) => {
    freshId = id
    freshEntry = entryFrom(get().nodes, r)
    apply(r, { selectedId: id, editingId: id }, 'none')
  }

  /** 元に戻した・やり直したあとに選ぶノード：記録の中で、今もあるノード */
  const pickSelection = (snap: Snapshot, nodes: readonly EditorNode[]): string | null => {
    for (const [id, n] of snap) if (n && nodes.some((x) => x.id === id)) return id
    const current = get().selectedId
    return nodes.some((x) => x.id === current) ? current : null
  }

  const resetSession = () => {
    freshId = null
    freshEntry = null
    history.clear()
  }

  return {
    status: 'idle',
    mapId: null,
    type: null,
    nodes: [],
    selectedId: null,
    editingId: null,
    saveStatus: { kind: 'idle' },
    canUndo: false,
    canRedo: false,
    connectingId: null,
    notice: null,

    open: async (mapId) => {
      queue?.dispose()
      queue = new SaveQueue(supabaseTransport, {
        onStatus: (s) => {
          if (get().mapId === mapId) set({ saveStatus: s })
        },
      })
      resetSession()
      set({ status: 'loading', mapId, type: null, nodes: [], selectedId: null, editingId: null, saveStatus: { kind: 'idle' }, canUndo: false, canRedo: false, connectingId: null, notice: null })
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
      resetSession()
      set({ status: 'idle', mapId: null, type: null, nodes: [], selectedId: null, editingId: null, saveStatus: { kind: 'idle' }, canUndo: false, canRedo: false, connectingId: null, notice: null })
    },

    flush: () => queue?.flush() ?? Promise.resolve(),

    select: (id) => {
      if (get().selectedId !== id) set({ selectedId: id })
    },

    startEdit: (id) => set({ selectedId: id, editingId: id }),

    finishEdit: (id, text) => {
      const { nodes, editingId } = get()
      if (editingId !== id) return
      const wasFresh = freshId === id
      const added = freshEntry
      freshId = null
      freshEntry = null
      const content = text ?? nodes.find((n) => n.id === id)?.content ?? ''
      // 足したばかりのノードが空のまま（またはEscで）終わったら、なかったことにする（履歴にも残さない）
      if (wasFresh && content.trim() === '') {
        const r = removeBranch(nodes, id)
        if (r) return apply(r, { editingId: null, selectedId: r.nextSelectedId }, 'none')
      }
      const r = text === null ? null : setContent(nodes, id, text)
      if (wasFresh && added) {
        // 「足す」と「文字を入れる」を1回の操作として履歴に積む
        const typed = r ? entryFrom(nodes, r) : null
        history.push(typed ? mergeEntries(added, typed) : added)
        if (r) apply(r, { editingId: null }, 'none')
        else set({ editingId: null, canUndo: history.canUndo, canRedo: history.canRedo })
        return
      }
      if (r) apply(r, { editingId: null })
      else set({ editingId: null })
    },

    addChild: (parentId) => {
      const id = newId()
      const r = addChild(get().nodes, parentId, id)
      if (r) applyFresh(r, id)
    },

    addSiblingBelow: (targetId) => {
      const id = newId()
      const r = addSiblingBelow(get().nodes, targetId, id)
      if (r) applyFresh(r, id)
    },

    remove: (id) => {
      const r = removeBranch(get().nodes, id)
      if (!r) return
      if (freshId && r.removedIds.includes(freshId)) {
        freshId = null
        freshEntry = null
      }
      apply(r, { selectedId: r.nextSelectedId, editingId: null })
    },

    move: (id, from, to) => {
      const r = moveBranch(get().nodes, id, from, to)
      if (r) apply(r)
    },

    reorder: (id, index) => {
      const r = reorderSibling(get().nodes, id, index)
      if (r) apply(r)
    },

    resetLayout: () => {
      const r = resetLayout(get().nodes)
      if (r) apply(r)
    },

    detach: (id, at) => {
      const r = detachBranch(get().nodes, id, at)
      if (r) apply(r, { selectedId: id, notice: null })
    },

    startConnect: (id) => {
      const target = get().nodes.find((n) => n.id === id)
      if (!target || target.isRoot) return
      set({ connectingId: id, selectedId: id, editingId: null, notice: null })
    },

    cancelConnect: () => {
      if (get().connectingId) set({ connectingId: null, notice: null })
    },

    connectTo: (parentId) => {
      const { nodes, connectingId } = get()
      if (!connectingId) return
      if (parentId === connectingId) return set({ connectingId: null, notice: null }) // 自分をもう一度選んだら、やめる
      const check = canConnect(nodes, connectingId, parentId)
      if (!check.ok) return set({ notice: check.reason })
      const r = reconnectBranch(nodes, connectingId, parentId)
      if (!r) return set({ notice: 'すでにこのノードにつながっています' })
      apply(r, { connectingId: null, selectedId: connectingId, notice: null })
    },

    addFloating: (at) => {
      if (get().editingId) return
      const id = newId()
      const r = addFloating(get().nodes, id, at)
      if (r) applyFresh(r, id)
    },

    clearNotice: () => {
      if (get().notice) set({ notice: null })
    },

    undo: () => {
      if (get().editingId) return // 文字の編集中は、入力欄の中の「元に戻す」を優先する
      const entry = history.takeUndo()
      if (!entry) return
      const r = applySnapshot(get().nodes, entry.before)
      apply(r, { selectedId: pickSelection(entry.before, r.nodes) }, 'none')
    },

    redo: () => {
      if (get().editingId) return
      const entry = history.takeRedo()
      if (!entry) return
      const r = applySnapshot(get().nodes, entry.after)
      apply(r, { selectedId: pickSelection(entry.after, r.nodes) }, 'none')
    },
  }
})
