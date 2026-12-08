import { describe, expect, it } from 'vitest'
import { toFlow } from './flowAdapter'
import { node, root } from './testNodes'

describe('toFlow', () => {
  const sample = [root(), node('a', 'root', { sortOrder: 0 }), node('b', 'root', { sortOrder: 1 }), node('a1', 'a')]

  it('ノードを全部描き、親子を線でつなぐ', () => {
    const { nodes, edges } = toFlow('logic_tree', sample)
    expect(nodes.map((n) => n.id).sort()).toEqual(['a', 'a1', 'b', 'root'])
    expect(edges.map((e) => `${e.source}>${e.target}`).sort()).toEqual(['a>a1', 'root>a', 'root>b'])
  })

  it('ロジックツリーは左から右（子は親より右）', () => {
    const { nodes } = toFlow('logic_tree', sample)
    const x = (id: string) => nodes.find((n) => n.id === id)!.position.x
    expect(x('a')).toBeGreaterThan(x('root'))
    expect(x('a1')).toBeGreaterThan(x('a'))
  })

  it('放射型は線をまっすぐ、ツリーは曲線にする', () => {
    expect(toFlow('radial', sample).edges[0].type).toBe('straight')
    expect(toFlow('why_tree', sample).edges[0].type).toBe('default')
  })

  it('循環しているデータでも止まらず、線を引かない', () => {
    const broken = [root(), node('p', 'q', {}), node('q', 'p', {})]
    const { nodes, edges } = toFlow('logic_tree', broken)
    expect(nodes).toHaveLength(3)
    expect(edges).toHaveLength(0)
  })
})

describe('toFlow のガイド', () => {
  const nodes = [root('root', { content: '' }), node('a', 'root', { content: '' })]
  const hint = (guide: boolean, id: string) => toFlow('why_tree', nodes, { guide }).nodes.find((n) => n.id === id)!.data.hint

  it('オンなら型ごとの問いかけ', () => {
    expect(hint(true, 'root')).toBe('気になっていること')
    expect(hint(true, 'a')).toBe('なぜそうなった？')
  })
  it('オフなら真ん中だけ「テーマを入力」、ほかは空', () => {
    expect(hint(false, 'root')).toBe('テーマを入力')
    expect(hint(false, 'a')).toBe('')
  })
  it('何も渡さなければオン', () => {
    expect(toFlow('why_tree', nodes).nodes.find((n) => n.id === 'a')!.data.hint).toBe('なぜそうなった？')
  })
})
