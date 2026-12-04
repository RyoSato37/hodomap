import { Link } from 'react-router-dom'

/** S-01 紹介ページ（中身は公開前に作る） */
export const LandingPage = () => (
  <main className="page">
    <h1>ほどマップ</h1>
    <p>頭のモヤモヤを、どの端末からでも、迷わず見える形に。</p>
    <ul>
      <li>通常の利用でマップ枚数の制限なし</li>
      <li>型は4つだけ。迷わない</li>
      <li>スマホでもPCでも同じマップ</li>
    </ul>
    <Link to="/login">
      <button type="button">はじめる</button>
    </Link>
    <p className="sub">
      <Link to="/terms">利用規約</Link>・<Link to="/privacy">プライバシーポリシー</Link>
    </p>
  </main>
)

/** S-07 利用規約・プライバシーポリシー（文章は公開前に用意する） */
export const LegalPage = ({ kind }: { kind: 'terms' | 'privacy' }) => (
  <main className="page">
    <h1>{kind === 'terms' ? '利用規約' : 'プライバシーポリシー'}</h1>
    <p className="sub">準備中です。</p>
    <Link to="/">トップに戻る</Link>
  </main>
)

/** S-08 エラー画面（ページそのものを開けなかったときだけ出す） */
export const NotFoundPage = () => (
  <main className="page">
    <h1>ページが見つかりません</h1>
    <Link to="/maps">
      <button type="button">トップに戻る</button>
    </Link>
  </main>
)

/** .env.local が未設定のときの案内（開発用） */
export const SetupNeededPage = () => (
  <main className="page">
    <h1>Supabaseの設定が必要です</h1>
    <p>
      プロジェクトのフォルダにある <code>.env.local</code> に、SupabaseのURLとanonキーを書いてから、
      <code>npm run dev</code> をやり直してください。
    </p>
    <p className="sub">service_roleキーは書かないでください。</p>
  </main>
)
