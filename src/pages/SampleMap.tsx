// 紹介ページに出すマップの見本（2026-12-12）。中身は架空。本物のマップ画面の写真ではなく、白黒の絵として描く
// 色は文字・枠・背景の色の変数を使うので、ダークモードでもそのまま見える
type Box = { x: number; y: number; w: number; text: string; kind: 'root' | 'head' | 'leaf' }

const W = 116 // 1つの枠の幅
const COLS = [64, 190, 316] // 3つの列の真ん中のx

const ROOT: Box = { x: 190, y: 26, w: 150, text: '今週のモヤモヤ', kind: 'root' }
const HEADS = ['事実', '気持ち', 'やること'] // 本物の3分けの見出しと同じ
const LEAVES = [
  ['締め切りが3つ', '返事してない連絡'],
  ['焦って手が止まる', '全部が中途半端'],
  ['近い締め切りから', '1件だけ返す'],
]

const H = { root: 40, head: 34, leaf: 34 }

const boxes: Box[] = [
  ROOT,
  ...HEADS.map((text, i) => ({ x: COLS[i], y: 112, w: W, text, kind: 'head' as const })),
  ...LEAVES.flatMap((col, i) => col.map((text, j) => ({ x: COLS[i], y: 178 + j * 54, w: W, text, kind: 'leaf' as const }))),
]

export const SampleMap = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 380 290" className={className} role="img" aria-label="マップの見本：「今週のモヤモヤ」を、事実・気持ち・やることの3つに分けて書いたマップ">
    {/* 線：真ん中→見出し、見出し→その下 */}
    <g fill="none" stroke="var(--color-text-sub)" strokeWidth="1.5" strokeLinecap="round">
      {COLS.map((cx) => (
        <path key={`r${cx}`} d={`M190 ${26 + H.root / 2} C190 80, ${cx} 70, ${cx} ${112 - H.head / 2}`} />
      ))}
      {COLS.map((cx) => (
        <path key={`h${cx}`} d={`M${cx} ${112 + H.head / 2} V${178 - H.leaf / 2} M${cx} ${178 + H.leaf / 2} V${232 - H.leaf / 2}`} />
      ))}
    </g>
    {boxes.map((b) => {
      const h = H[b.kind]
      return (
        <g key={b.text}>
          <rect
            x={b.x - b.w / 2}
            y={b.y - h / 2}
            width={b.w}
            height={h}
            rx={b.kind === 'root' ? 20 : 10}
            fill={b.kind === 'root' ? 'var(--color-accent)' : b.kind === 'head' ? 'var(--color-surface)' : 'var(--color-bg)'}
            stroke={b.kind === 'root' ? 'none' : 'var(--color-border)'}
            strokeWidth="1.2"
          />
          <text
            x={b.x}
            y={b.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={b.kind === 'root' ? 14 : 12.5}
            fontWeight={b.kind === 'leaf' ? 400 : 700}
            fill={b.kind === 'root' ? 'var(--color-accent-text)' : 'var(--color-text)'}
          >
            {b.text}
          </text>
        </g>
      )
    })}
  </svg>
)
