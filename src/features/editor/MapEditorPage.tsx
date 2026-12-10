import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Controls, ReactFlow, ViewportPortal, type NodeChangeset, type NodeTypes, type ReactFlowInstance } from '@xyflow/react'
import type { MindFlowNode } from './flowAdapter'
import '@xyflow/react/dist/style.css'
import { useSession } from '../auth/useSession'
import { displayTitle } from '../maps/listModel'
import { showGuideOf } from '../settings/settingsModel'
import { TagBar } from '../tags/TagBar'
import { useMapTags } from '../tags/useMapTags'
import { EditorMenu } from './EditorMenu'
import { EditorToolbar } from './EditorToolbar'
import { useEditorStore } from './editorStore'
import { toFlow } from './flowAdapter'
import type { Point } from './layout'
import { MindNode } from './MindNode'
import { findSlot, type Slot } from './reorder'
import { statusLabel } from './saveQueue'
import { subtreeIds } from './tree'
import styles from './MapEditor.module.css'

// React Flowに「type: 'mind'のノードはMindNodeで描く」と教える。毎回作り直さないよう外に置く
const nodeTypes: NodeTypes = { mind: MindNode }

/** 指で触った操作か（スマホ・タブレット）。マウスの2回目のクリックで編集を始めると、ダブルクリックと競合するため */
const isTouch = (e: { nativeEvent: Event }) => {
  const ev = e.nativeEvent
  if ('pointerType' in ev) return (ev as PointerEvent).pointerType === 'touch'
  return window.matchMedia('(pointer: coarse)').matches
}

/** 空白（ノードや線ではないところ）を押したか */
const isPane = (target: EventTarget | null) =>
  target instanceof Element && target.classList.contains('react-flow__pane')

/** スマホで空白を長押ししたと見なす時間 */
const LONG_PRESS_MS = 500

/** 入力欄・ボタンなどにフォーカスがあるときは、画面全体のキー操作を動かさない */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

/**
 * ドラッグ中の様子。動かしているノードの枝（ids）を、まとめてoffsetだけずらして見せる。
 * slot＝兄弟のあいだに近づいているときの入る場所（線を出す。離したら入れ替え）
 */
type DragState = { id: string; start: Point; offset: Point; ids: Set<string>; slot: Slot | null }

/** S-04 マップ画面。表示・選択・文字の編集・追加・削除・保存・ドラッグ・元に戻すまで */
export const MapEditorPage = () => {
  const { mapId } = useParams()
  const status = useEditorStore((s) => s.status)
  const type = useEditorStore((s) => s.type)
  const nodes = useEditorStore((s) => s.nodes)
  const selectedId = useEditorStore((s) => s.selectedId)
  const saveStatus = useEditorStore((s) => s.saveStatus)
  const editingId = useEditorStore((s) => s.editingId)
  const connectingId = useEditorStore((s) => s.connectingId)
  const notice = useEditorStore((s) => s.notice)
  const { open, close, flush, select, startEdit, move, reorder, connectTo, cancelConnect, addFloating, clearNotice } =
    useEditorStore.getState()
  // 画面の座標をマップの座標に直すために使う（浮いたノードを置く位置）
  const [rf, setRf] = useState<ReactFlowInstance<MindFlowNode> | null>(null)
  // スマホの長押し（空白を長押しで浮いたノード）
  const pressRef = useRef<{ timer: number; x: number; y: number } | null>(null)
  // 画面に触れている指の数。2本以上なら拡大・縮小なので、長押しとは見なさない（2026-12-11）
  const touchesRef = useRef(0)
  const cancelPress = () => {
    if (pressRef.current) window.clearTimeout(pressRef.current.timer)
    pressRef.current = null
  }

  // 知らせは数秒で消す
  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(clearNotice, 3500)
    return () => window.clearTimeout(t)
  }, [notice, clearNotice])
  const [drag, setDrag] = useState<DragState | null>(null)
  const tags = useMapTags(mapId)

  useEffect(() => {
    if (mapId) void open(mapId)
    return () => close()
  }, [mapId, open, close])

  // タブを切り替えたり、アプリを閉じたりしたら、保存待ちをすぐ送る（詳細設計書 5章）
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    const onPageHide = () => void flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [flush])

  // PCのキー操作：Tabで子、Enterで下、Delete/Backspaceで削除、F2で編集、Escで選択をやめる、⌘Zで元に戻す
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const s = useEditorStore.getState()
      if (s.status !== 'ready' || s.editingId || isTyping(e.target) || e.isComposing) return
      // 元に戻す：⌘Z（WindowsはCtrl+Z）。やり直す：⌘⇧Z（Ctrl+Shift+Z、Ctrl+Y）
      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        const key = e.key.toLowerCase()
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault()
          s.undo()
        } else if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault()
          s.redo()
        }
        return
      }
      if (e.altKey) return
      const id = s.selectedId
      if (e.key === 'Escape') return s.connectingId ? s.cancelConnect() : s.select(null)
      if (!id) return
      if (e.key === 'Tab') {
        e.preventDefault()
        s.addChild(id)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        s.addSiblingBelow(id)
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        s.remove(id)
      } else if (e.key === 'F2') {
        e.preventDefault()
        s.startEdit(id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // React Flowが測ったノードの大きさ。ノードを作り直すたびに測り直しになると、
  // 一瞬ノードが消えてクリックが空振りするので、測った大きさを覚えて渡し続ける
  const [sizes, setSizes] = useState<Record<string, { width: number; height: number }>>({})
  const onNodesChange = (changes: NodeChangeset<MindFlowNode>) => {
    const measured: Record<string, { width: number; height: number }> = {}
    for (const c of changes.getByType('dimensions')) if (c.dimensions) measured[c.id] = c.dimensions
    if (Object.keys(measured).length) setSizes((prev) => ({ ...prev, ...measured }))
  }

  // 配置の計算はノードが変わったときだけ（ドラッグ中に毎回計算し直さない）
  // 白紙のガイド（空のノードの問いかけ）を出すか。設定画面で切り替えると、すぐここにも反映される
  const { session } = useSession()
  // ⋯メニューで切り替えたときは、保存の返事を待たずにすぐ見た目を変える（失敗したら設定の値に戻る）
  const [guideOverride, setGuideOverride] = useState<boolean | null>(null)
  const guide = guideOverride ?? showGuideOf(session?.user.user_metadata)
  const base = useMemo(() => (type ? toFlow(type, nodes, { guide }) : { nodes: [], edges: [] }), [type, nodes, guide])
  const positions = useMemo(() => new Map(base.nodes.map((n) => [n.id, n.position])), [base])

  const flow = useMemo(() => {
    const f = base
    return {
      ...f,
      nodes: f.nodes.map((n) => ({
        ...n,
        // ドラッグ中は、枝ごと同じだけずらして見せる（離したときに保存する）
        position: drag?.ids.has(n.id)
          ? { x: n.position.x + drag.offset.x, y: n.position.y + drag.offset.y }
          : n.position,
        measured: sizes[n.id],
        // 選ばれているノードの印は、画面側の状態（selectedId）で決める
        selected: n.id === selectedId,
        // 文字を編集しているノードは動かさない（文字を選ぶ操作とぶつかるため）
        draggable: n.id !== editingId,
      })),
    }
  }, [base, selectedId, sizes, drag, editingId])
  const title = displayTitle(nodes.find((n) => n.isRoot)?.content ?? '')

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to="/maps" className={styles.back}>
          ← 一覧
        </Link>
        <span className={styles.title}>{status === 'ready' ? title : ''}</span>
        <span className={saveStatus.kind === 'error' ? styles.saveError : styles.saveStatus} role="status">
          {statusLabel(saveStatus)}
        </span>
        {status === 'ready' && mapId && <EditorMenu mapId={mapId} tags={tags} guide={guide} onGuideChange={setGuideOverride} />}
      </header>
      {/* タグの付け外し（PC。スマホは⋯メニューの中） */}
      {status === 'ready' && <TagBar tags={tags} className={styles.tagRow} />}

      {(status === 'idle' || status === 'loading') && <p className={styles.message}>読み込んでいます…</p>}

      {status === 'notFound' && (
        <div className={styles.message}>
          <p>マップが見つかりません。</p>
          <Link to="/maps">一覧に戻る</Link>
        </div>
      )}

      {status === 'inTrash' && (
        <div className={styles.message}>
          <p>このマップはゴミ箱に入っています。</p>
          <Link to="/trash">ゴミ箱を開く</Link>
        </div>
      )}

      {status === 'error' && (
        <div className={styles.message}>
          <p>マップを読み込めませんでした。通信を確かめてください。</p>
          <button type="button" onClick={() => mapId && void open(mapId)}>
            もう一度読み込む
          </button>
        </div>
      )}

      {status === 'ready' && (
        <>
          <div className={styles.canvas}>
            {connectingId && (
              <div className={styles.connectBanner} role="status">
                <span>つなぐ先（新しい親）のノードを選んでください</span>
                <button type="button" className="secondary" onClick={cancelConnect}>
                  やめる
                </button>
              </div>
            )}
            {notice && (
              <p className={styles.notice} role="alert">
                {notice}
              </p>
            )}
            <ReactFlow
              nodes={flow.nodes}
              edges={flow.edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              nodeOrigin={[0.5, 0.5]} // 計算した位置をノードの真ん中に合わせる
              fitView
              fitViewOptions={{ padding: 0.2, maxZoom: 1.2 }}
              minZoom={0.1}
              maxZoom={2}
              zoomOnDoubleClick={false} // ダブルクリックは文字の編集に使う（詳細設計書 5章）
              nodeDragThreshold={4} // 4px以上動かしたらドラッグ（それより小さいとクリック扱い）
              onNodeDragStart={(_, node) => {
                select(node.id)
                setDrag({
                  id: node.id,
                  start: node.position,
                  offset: { x: 0, y: 0 },
                  ids: new Set(subtreeIds(useEditorStore.getState().nodes, node.id)),
                  slot: null,
                })
              }}
              onNodeDrag={(_, node) =>
                setDrag((d) =>
                  d && d.id === node.id
                    ? {
                        ...d,
                        offset: { x: node.position.x - d.start.x, y: node.position.y - d.start.y },
                        slot: type
                          ? findSlot(type, useEditorStore.getState().nodes, positions, d.id, node.position, node.measured?.width)
                          : null,
                      }
                    : d,
                )
              }
              onNodeDragStop={(_, node) => {
                // 線が出ていれば兄弟の順番を入れ替え、出ていなければ自由に移動
                if (drag && drag.id === node.id) {
                  if (drag.slot) reorder(node.id, drag.slot.index)
                  else move(node.id, drag.start, node.position)
                }
                setDrag(null)
              }}
              nodesConnectable={false}
              deleteKeyCode={null} // 削除はこの画面のキー操作で行う（React Flow自身には消させない）
              onNodeClick={(e, node) => {
                // つなぎ直す途中なら、選んだノードが新しい親になる
                if (useEditorStore.getState().connectingId) return connectTo(node.id)
                // スマホ：選んでいるノードをもう一度タップしたら編集。PCはダブルクリックで編集
                if (isTouch(e) && node.id === useEditorStore.getState().selectedId) startEdit(node.id)
                else select(node.id)
              }}
              onNodeDoubleClick={(_, node) => {
                if (!useEditorStore.getState().connectingId) startEdit(node.id)
              }}
              onPaneClick={() => (useEditorStore.getState().connectingId ? cancelConnect() : select(null))}
              onInit={setRf}
              // PC：空白をダブルクリックで、どこにもつながらない浮いたノードを作る
              onDoubleClick={(e) => {
                if (!rf || !isPane(e.target) || useEditorStore.getState().connectingId) return
                addFloating(rf.screenToFlowPosition({ x: e.clientX, y: e.clientY }))
              }}
              // スマホ：空白を長押し（動かさずに0.5秒）で、浮いたノードを作る
              // 2本目の指が触れたら（拡大・縮小）、画面が動き出したら、長押しは取り消す
              onPointerDown={(e) => {
                if (e.pointerType !== 'touch') return
                // 1本目の指（isPrimary）で数え直す。指を離したことを取りこぼしても、次の操作で元に戻る
                touchesRef.current = e.isPrimary ? 1 : touchesRef.current + 1
                cancelPress()
                if (touchesRef.current > 1 || !isPane(e.target)) return
                const { clientX: x, clientY: y } = e
                pressRef.current = {
                  x,
                  y,
                  timer: window.setTimeout(() => {
                    pressRef.current = null
                    if (rf && !useEditorStore.getState().connectingId) addFloating(rf.screenToFlowPosition({ x, y }))
                  }, LONG_PRESS_MS),
                }
              }}
              onPointerMove={(e) => {
                const p = pressRef.current
                if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) cancelPress()
              }}
              onPointerUp={(e) => {
                if (e.pointerType === 'touch') touchesRef.current = Math.max(0, touchesRef.current - 1)
                cancelPress()
              }}
              onPointerCancel={(e) => {
                if (e.pointerType === 'touch') touchesRef.current = Math.max(0, touchesRef.current - 1)
                cancelPress()
              }}
              onMoveStart={cancelPress}
            >
              <Controls showInteractive={false} position="bottom-right" />
              {drag?.slot && (
                <ViewportPortal>
                  <svg className={styles.dropLine} aria-hidden="true">
                    <line
                      x1={drag.slot.line.from.x}
                      y1={drag.slot.line.from.y}
                      x2={drag.slot.line.to.x}
                      y2={drag.slot.line.to.y}
                    />
                  </svg>
                </ViewportPortal>
              )}
            </ReactFlow>
          </div>
          <EditorToolbar positionOf={(id) => positions.get(id)} />
        </>
      )}
    </div>
  )
}
