import { Link } from 'react-router-dom'
import { HodomapMark } from './HodomapMark'
import { PRIVACY, TERMS } from './legalText'
import styles from './StaticPages.module.css'

/** S-01 紹介ページ（2026-12-09 新しいロゴと考え方で作り直し）。文章は公開前に見直す */
export const LandingPage = () => (
  <main className={styles.landing}>
    <section className={styles.hero}>
      <HodomapMark size={148} className={styles.mark} />
      <h1 className={styles.name}>ほどマップ</h1>
      {/* スマホで「通／す」のように変なところで折れないよう、意味のまとまりで折り返す */}
      <p className={styles.catch}>
        <span>頭のモヤモヤを、</span>
        <span>ほどいて、筋を通す。</span>
      </p>
      <p className={styles.lead}>書き出して、つないで、整える。どの端末からでも迷わず使える、静かなマインドマップです。</p>
      <div className={styles.actions}>
        <Link to="/signup" className={styles.primary}>
          はじめる
        </Link>
        <Link to="/login" className={styles.secondary}>
          ログイン
        </Link>
      </div>
    </section>

    <section className={styles.features} aria-label="ほどマップの特長">
      <div className={styles.feature}>
        <h2>型は4つだけ</h2>
        <p>放射型・ロジックツリー・Whyツリー・3分け。何を書くかに合わせて選ぶだけで、使い方に迷いません。</p>
      </div>
      <div className={styles.feature}>
        <h2>白紙でも、書き始められる</h2>
        <p>空のノードに「何があった？」「なぜそうなった？」のような問いかけが薄く出ます。慣れたら消せます。</p>
      </div>
      <div className={styles.feature}>
        <h2>どの端末でも、同じマップ</h2>
        <p>スマホでもPCでも、続きからそのまま。通常の利用で、マップの枚数に制限はありません。</p>
      </div>
      <div className={styles.feature}>
        <h2>書いたことは、あなただけのもの</h2>
        <p>マップはほかの利用者から見えません。中身を広告に使ったり、勝手にAIへ送ったりもしません。</p>
      </div>
    </section>

    <section className={styles.story}>
      <h2>このマークについて</h2>
      <p>丸は人間、点はアイデア。外から入ってきたアイデアが、丸の中でまとまって考えになり、斜め上の発想で人の枠を超えていく。それは静かに、凛と進む。</p>
      <p className="sub">丸は手で描いた形のまま。整えすぎないほうが、人間らしいから。</p>
    </section>

    <footer className={styles.footer}>
      <Link to="/terms">利用規約</Link>
      <Link to="/privacy">プライバシーポリシー</Link>
    </footer>
  </main>
)

/** S-07 利用規約・プライバシーポリシー（本文は legalText.ts。公開前に【】を埋める） */
export const LegalPage = ({ kind }: { kind: 'terms' | 'privacy' }) => {
  const doc = kind === 'terms' ? TERMS : PRIVACY
  return (
    <main className="page">
      <article className={styles.legal}>
        <h1>{doc.title}</h1>
        <p>{doc.intro}</p>
        {doc.sections.map((s) => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            {s.paragraphs?.map((p) => <p key={p}>{p}</p>)}
            {s.items && (
              <ul>
                {s.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <p className="sub">{doc.footer}</p>
        <p className="sub">
          <Link to={kind === 'terms' ? '/privacy' : '/terms'}>{kind === 'terms' ? 'プライバシーポリシー' : '利用規約'}</Link>
          ・<Link to="/">トップに戻る</Link>
        </p>
      </article>
    </main>
  )
}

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
