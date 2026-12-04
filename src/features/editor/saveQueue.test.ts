import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SaveQueue, statusLabel, toRow, type NodeRow, type SaveStatus, type Transport } from './saveQueue'
import { node } from './testNodes'

const row = (id: string, parentId: string | null = null, content = id): NodeRow =>
  toRow(node(id, parentId, { content, x: parentId ? null : 0, y: parentId ? null : 0 }))

const fakeTransport = () => {
  const calls: Array<{ kind: 'upsert'; rows: NodeRow[] } | { kind: 'remove'; ids: string[] }> = []
  let fail = 0
  let inFlight = 0
  let maxInFlight = 0
  const gate = { release: () => {} }
  let hold = false
  const wait = () =>
    new Promise<void>((res) => {
      if (!hold) return res()
      gate.release = res
    })
  const t: Transport = {
    upsert: async (rows) => {
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      await wait()
      inFlight--
      if (fail > 0) {
        fail--
        throw new Error('network')
      }
      calls.push({ kind: 'upsert', rows })
    },
    remove: async (ids) => {
      calls.push({ kind: 'remove', ids })
    },
  }
  return {
    t,
    calls,
    failNext: (n = 1) => (fail = n),
    hold: () => (hold = true),
    release: () => {
      hold = false
      gate.release()
    },
    maxInFlight: () => maxInFlight,
  }
}

describe('SaveQueue', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('文字入力は手が止まってから1回だけ、最新の内容を送る', async () => {
    const f = fakeTransport()
    const q = new SaveQueue(f.t)
    q.upsert(row('a', null, 'こ'), 1000)
    await vi.advanceTimersByTimeAsync(500)
    q.upsert(row('a', null, 'こんにちは'), 1000)
    await vi.advanceTimersByTimeAsync(999)
    expect(f.calls).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(f.calls).toEqual([{ kind: 'upsert', rows: [row('a', null, 'こんにちは')] }])
  })

  it('親から順に送り、削除は追加・変更のあとに送る', async () => {
    const f = fakeTransport()
    const q = new SaveQueue(f.t)
    q.remove('old')
    q.upsert(row('child', 'parent'))
    q.upsert(row('parent'))
    await q.flush()
    expect(f.calls[0]).toEqual({ kind: 'upsert', rows: [row('parent'), row('child', 'parent')] })
    expect(f.calls[1]).toEqual({ kind: 'remove', ids: ['old'] })
  })

  it('送信は同時に1本だけ。送っている間の変更は、終わってから最新だけ送る', async () => {
    const f = fakeTransport()
    const q = new SaveQueue(f.t)
    f.hold()
    q.upsert(row('a', null, 'v1'))
    await vi.advanceTimersByTimeAsync(0)
    q.upsert(row('a', null, 'v2'))
    q.upsert(row('a', null, 'v3'))
    const done = q.flush()
    f.release()
    await done
    await vi.advanceTimersByTimeAsync(0)
    expect(f.maxInFlight()).toBe(1)
    const sent = f.calls.filter((c) => c.kind === 'upsert').map((c) => c.rows.map((r) => r.content))
    expect(sent).toEqual([['v1'], ['v3']])
    expect(q.hasPending()).toBe(false)
  })

  it('失敗したら「保存できませんでした」にして、自動で送り直す', async () => {
    const f = fakeTransport()
    const statuses: SaveStatus['kind'][] = []
    const q = new SaveQueue(f.t, { onStatus: (s) => statuses.push(s.kind), retryDelayMs: 2000 })
    f.failNext(1)
    q.upsert(row('a'))
    await vi.advanceTimersByTimeAsync(0)
    expect(statuses).toContain('error')
    expect(q.hasPending()).toBe(true)
    await vi.advanceTimersByTimeAsync(2000)
    expect(f.calls).toHaveLength(1)
    expect(statuses.at(-1)).toBe('saved')
  })

  it('失敗中にもっと新しい変更があれば、そちらを送る', async () => {
    const f = fakeTransport()
    const q = new SaveQueue(f.t, { retryDelayMs: 1000 })
    f.failNext(1)
    q.upsert(row('a', null, '古い'))
    await vi.advanceTimersByTimeAsync(0)
    q.upsert(row('a', null, '新しい'), 5000)
    await q.flush()
    expect(f.calls).toEqual([{ kind: 'upsert', rows: [row('a', null, '新しい')] }])
  })

  it('保存済みの表示に時刻が出る', () => {
    expect(statusLabel({ kind: 'saved', at: new Date(2026, 11, 4, 21, 5) })).toBe('保存済み 21:05')
    expect(statusLabel({ kind: 'error', message: 'x' })).toBe('保存できませんでした')
  })
})
