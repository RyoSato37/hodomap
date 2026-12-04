import { useEffect, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Controls, ReactFlow, type NodeTypes } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useEditorStore } from './editorStore'
import { toFlow } from './flowAdapter'
import { MindNode } from './MindNode'
import { displayTitle } from '../maps/listModel'
import styles from './MapEditor.module.css'

// React Flowに「type: 'mind'のノードはMindNodeで描く」と教える。毎回作り直さないよう外に置く
const nodeTypes: NodeTypes = { mind: MindNode }

/** S-04 マップ画面。この工程では「開いて表示する」まで（追加・編集・保存は次の工程で足す） */
export const MapEditorPage = () => {
  const { mapId } = useParams()
  const status = useEditorStore((s) => s.status)
  const type = useEditorStore((s) => s.type)
  const nodes = useEditorStore((s) => s.nodes)
  const open = useEditorStore((s) => s.open)
  const close = useEditorStore((s) => s.close)

  useEffect(() => {
    if (mapId) void open(mapId)
    return () => close()
  }, [mapId, open, close])

  const flow = useMemo(() => (type ? toFlow(type, nodes) : { nodes: [], edges: [] }), [type, nodes])
  const title = displayTitle(nodes.find((n) => n.isRoot)?.content ?? '')

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to="/maps" className={styles.back}>
          ← 一覧
        </Link>
        <span className={styles.title}>{status === 'ready' ? title : ''}</span>
        {/* 保存の表示と⋯メニューはこのあとの工程でここに置く */}
      </header>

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
        <div className={styles.canvas}>
          <ReactFlow
            nodes={flow.nodes}
            edges={flow.edges}
            nodeTypes={nodeTypes}
            nodeOrigin={[0.5, 0.5]} // 計算した位置をノードの真ん中に合わせる
            fitView
            fitViewOptions={{ padding: 0.2, maxZoom: 1.2 }}
            minZoom={0.1}
            maxZoom={2}
            zoomOnDoubleClick={false} // ダブルクリックは文字の編集に使う（詳細設計書 5章）
            nodesDraggable={false} // ドラッグは工程「ドラッグ」で有効にする
            nodesConnectable={false}
          >
            <Controls showInteractive={false} position="bottom-right" />
          </ReactFlow>
        </div>
      )}
    </div>
  )
}
