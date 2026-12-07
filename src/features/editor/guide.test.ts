import { describe, expect, it } from 'vitest'
import { hintFor } from './guide'
import type { EditorNode, MapType } from './model'
import { node, root } from './testNodes'

const mapOf = (nodes: EditorNode[]) => new Map(nodes.map((n) => [n.id, n]))

describe('hintFor', () => {
  it('真ん中は型ごとの問いかけ', () => {
    const r = root()
    expect(hintFor('radial', r, mapOf([r]))).toBe('今、頭にあること')
    expect(hintFor('why_tree', r, mapOf([r]))).toBe('気になっていること')
    expect(hintFor('logic_tree', r, mapOf([r]))).toBe('分けて考えたいこと')
  })

  it('3分けは、見出しの下で問いかけを変える（孫の代でも同じ）', () => {
    const nodes = [
      root(),
      node('fact', 'root', { content: '事実' }),
      node('feel', 'root', { content: '気持ち' }),
      node('todo', 'root', { content: 'やること' }),
      node('f1', 'fact', { content: '' }),
      node('f2', 'f1', { content: '' }),
      node('e1', 'feel', { content: '' }),
      node('t1', 'todo', { content: '' }),
    ]
    const byId = mapOf(nodes)
    const hint = (id: string) => hintFor('three_split', byId.get(id)!, byId)
    expect(hint('f1')).toBe('何があった？')
    expect(hint('f2')).toBe('何があった？')
    expect(hint('e1')).toBe('どう感じた？')
    expect(hint('t1')).toBe('次に何をする？')
  })

  it('3分けで見出しを書き換えていたり、見出しと同じ段に足したりしたら、ふつうの問いかけ', () => {
    const nodes = [root(), node('h', 'root', { content: '気になること' }), node('c', 'h', { content: '' }), node('new', 'root', { content: '' })]
    const byId = mapOf(nodes)
    expect(hintFor('three_split', byId.get('c')!, byId)).toBe('思いつくこと')
    expect(hintFor('three_split', byId.get('new')!, byId)).toBe('思いつくこと')
  })

  it('ほかの型の子は、型ごとの問いかけ', () => {
    const nodes = [root(), node('a', 'root', { content: '' })]
    const byId = mapOf(nodes)
    const a = byId.get('a')!
    const expected: Record<MapType, string> = {
      radial: 'ほかに浮かぶことは？',
      logic_tree: '分けると何がある？',
      why_tree: 'なぜそうなった？',
      three_split: '思いつくこと',
    }
    for (const type of Object.keys(expected) as MapType[]) expect(hintFor(type, a, byId)).toBe(expected[type])
  })

  it('浮いたノードや壊れたデータでも止まらない', () => {
    const nodes = [root(), node('p', 'q', { content: '' }), node('q', 'p', { content: '' }), node('float', null, { content: '' })]
    const byId = mapOf(nodes)
    expect(hintFor('three_split', byId.get('p')!, byId)).toBe('思いつくこと')
    expect(hintFor('radial', byId.get('float')!, byId)).toBe('ほかに浮かぶことは？')
  })

  it('問いかけはすべて10文字以内（編集欄の幅に収まる）', () => {
    const r = root()
    const nodes = [r, node('fact', 'root', { content: '事実' }), node('x', 'fact', { content: '' }), node('y', 'root', { content: '' })]
    const byId = mapOf(nodes)
    for (const type of ['radial', 'logic_tree', 'why_tree', 'three_split'] as MapType[]) {
      for (const n of nodes) expect([...hintFor(type, n, byId)].length).toBeLessThanOrEqual(10)
    }
  })
})
