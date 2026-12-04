import { describe, expect, it } from 'vitest'
import { exportMarkdown } from './markdown'
import { node, root } from './testNodes'

describe('exportMarkdown', () => {
  it('詳細設計書の例どおりに書き出す', () => {
    const nodes = [
      root('r', { content: '仕事のモヤモヤ' }),
      node('a', 'r', { content: '残業が多い', sortOrder: 0 }),
      node('a1', 'a', { content: '会議が長い' }),
      node('b', 'r', { content: '評価が不安', sortOrder: 1 }),
      node('f', null, { content: '転職？', x: 300, y: 0 }),
    ]
    expect(exportMarkdown('radial', ['仕事', '家族'], nodes)).toBe(
      [
        '# 仕事のモヤモヤ',
        '型：放射型　タグ：仕事, 家族',
        '',
        '- 残業が多い',
        '    - 会議が長い',
        '- 評価が不安',
        '',
        '## つながっていないノード',
        '- 転職？',
        '',
      ].join('\n'),
    )
  })

  it('タグがなければ型だけ。浮いたノードがなければ見出しを出さない', () => {
    const md = exportMarkdown('why_tree', [], [root('r', { content: '残業' }), node('a', 'r', { content: 'なぜ？' })])
    expect(md).toBe('# 残業\n型：Whyツリー\n\n- なぜ？\n')
  })

  it('真ん中が空なら「無題のマップ」', () => {
    expect(exportMarkdown('radial', [], [root('r', { content: '  ' })])).toBe('# 無題のマップ\n型：放射型\n')
  })

  it('複数行の文字は、箇条書きの続きとして字下げする', () => {
    const md = exportMarkdown('radial', [], [root('r', { content: 'テーマ' }), node('a', 'r', { content: '1行目\n2行目' })])
    expect(md).toContain('- 1行目\n  2行目')
  })

  it('循環したデータでも止まる', () => {
    const md = exportMarkdown('radial', [], [root('r'), node('x', 'y', { content: 'X' }), node('y', 'x', { content: 'Y' })])
    expect(md).toContain('## つながっていないノード')
  })
})
