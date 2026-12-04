// 保存の仕組み（詳細設計書 5章「保存の流れ」）
// - 送信は1本ずつ。送っている間に変わったものは、終わってから最新だけ送る
// - 追加・変更は親から順に、削除はそのあとに送る（子を先に送ると外部キーで失敗するため。
//   削除を先に送ると、つなぎ替えたばかりの子まで連鎖で消えてしまうため）
// - 失敗したら保存待ちに戻し、少し待って自動で送り直す
import { parentsFirst } from './tree'
import type { EditorNode } from './model'

export type NodeRow = {
  id: string
  map_id: string
  parent_id: string | null
  is_root: boolean
  content: string
  x: number | null
  y: number | null
  sort_order: number
}

export const toRow = (n: EditorNode): NodeRow => ({
  id: n.id,
  map_id: n.mapId,
  parent_id: n.parentId,
  is_root: n.isRoot,
  content: n.content,
  x: n.x,
  y: n.y,
  sort_order: n.sortOrder,
})

export type Transport = {
  upsert: (rows: NodeRow[]) => Promise<void>
  remove: (ids: string[]) => Promise<void>
}

export type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: Date }
  | { kind: 'error'; message: string }

type Op = { kind: 'upsert'; row: NodeRow } | { kind: 'delete'; id: string }

export type SaveQueueOptions = {
  onStatus?: (s: SaveStatus) => void
  /** 1回目の送り直しまでの待ち時間。失敗が続くと倍々に延び、最大maxRetryDelayMs */
  retryDelayMs?: number
  maxRetryDelayMs?: number
  now?: () => Date
}

export class SaveQueue {
  private transport: Transport
  private opts: Required<SaveQueueOptions>
  private pending = new Map<string, Op>()
  private running: Promise<void> | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private failures = 0

  constructor(transport: Transport, opts: SaveQueueOptions = {}) {
    this.transport = transport
    this.opts = {
      onStatus: opts.onStatus ?? (() => {}),
      retryDelayMs: opts.retryDelayMs ?? 2000,
      maxRetryDelayMs: opts.maxRetryDelayMs ?? 30000,
      now: opts.now ?? (() => new Date()),
    }
  }

  /** 追加・変更を積む。同じノードは最新の内容だけ残す。delayMsは送るまでの待ち時間（文字入力は1000） */
  upsert(row: NodeRow, delayMs = 0): void {
    this.pending.set(row.id, { kind: 'upsert', row })
    this.schedule(delayMs)
  }

  /** 削除を積む */
  remove(id: string, delayMs = 0): void {
    this.pending.set(id, { kind: 'delete', id })
    this.schedule(delayMs)
  }

  /** 保存待ちがあるか（画面に戻ったときに読み直すかの判断に使う） */
  hasPending(): boolean {
    return this.pending.size > 0 || this.running !== null
  }

  /** 待たずに今すぐ送る（画面を閉じる・隠れるとき） */
  flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
    return this.run()
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }

  private schedule(delayMs: number): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      void this.run()
    }, delayMs)
  }

  private run(): Promise<void> {
    // 送っている最中なら、それが終わってから続きを送る（同時に2本は送らない）
    if (this.running) {
      return this.running.then(() => (this.pending.size > 0 ? this.run() : undefined))
    }
    if (this.pending.size === 0) return Promise.resolve()

    const batch = new Map(this.pending)
    this.pending.clear()
    this.opts.onStatus({ kind: 'saving' })

    const upserts = parentsFirst(
      [...batch.values()]
        .filter((op): op is Extract<Op, { kind: 'upsert' }> => op.kind === 'upsert')
        .map((op) => op.row),
      (row) => row.parent_id,
    )
    const deletes = [...batch.values()]
      .filter((op): op is Extract<Op, { kind: 'delete' }> => op.kind === 'delete')
      .map((op) => op.id)

    this.running = (async () => {
      try {
        if (upserts.length) await this.transport.upsert(upserts)
        if (deletes.length) await this.transport.remove(deletes)
        this.failures = 0
        this.opts.onStatus(this.pending.size > 0 ? { kind: 'saving' } : { kind: 'saved', at: this.opts.now() })
      } catch (e) {
        // 送れなかった分を戻す。ただし、その間にもっと新しい変更が積まれていたらそちらを優先
        for (const [id, op] of batch) if (!this.pending.has(id)) this.pending.set(id, op)
        this.failures += 1
        const message = e instanceof Error ? e.message : String(e)
        this.opts.onStatus({ kind: 'error', message })
        const delay = Math.min(this.opts.retryDelayMs * 2 ** (this.failures - 1), this.opts.maxRetryDelayMs)
        this.schedule(delay)
      } finally {
        this.running = null
      }
    })()
    return this.running.then(() => {
      if (this.pending.size > 0 && this.failures === 0 && !this.timer) return this.run()
    })
  }
}

/** 「保存済み 21:05」の表示用 */
export const statusLabel = (s: SaveStatus): string => {
  switch (s.kind) {
    case 'idle':
      return ''
    case 'saving':
      return '保存中…'
    case 'saved':
      return `保存済み ${String(s.at.getHours()).padStart(2, '0')}:${String(s.at.getMinutes()).padStart(2, '0')}`
    case 'error':
      return '保存できませんでした'
  }
}
