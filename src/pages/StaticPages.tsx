import { Link } from 'react-router-dom'
import { HodomapMark } from './HodomapMark'
import { PRIVACY, TERMS } from './legalText'
import { SampleMap } from './SampleMap'
import styles from './StaticPages.module.css'

/** S-01 紹介ページ（2026-12-09 新しいロゴで作り直し、2026-12-12 文言を使う人の目線で見直し） */
const TYPES = [
  { want: '気持ちを整理したい', how: '「何があった？」「どう感じた？」「次にどうする？」の3つに分けて書きます。', name: '3分け' },
  { want: '原因を知りたい', how: '「なぜ？」を重ねて、モヤモヤの根っこまでたどります。', name: 'Whyツリー' },
  { want: 'やることを分けたい', how: '大きなことを、手をつけられる大きさまで分けていきます。', name: 'ロジックツリー' },
  { want: '思いつくまま広げたい', how: '真ん中から、浮かんだことを自由に広げます。', name: '放射型' },
]

export const LandingPage = () => (
  <main className={styles.landing}>
    <section className={styles.hero}>
      <HodomapMark size={148} className={styles.mark} />
      <h1 className={styles.name}>ほどマップ</h1>
      {/* スマホで変なところで折れないよう、意味のまとまりで折り返す */}
      <p className={styles.catch}>
        <span>頭の中のモヤモヤを、</span>
        <span>出して、ほどいて、整える。</span>
      </p>
      <p className={styles.lead}>
        やることも、気持ちも、絡まったままで大丈夫。思いつくまま書き出して、つないでいくと、次の一歩が見えてきます。
      </p>
      <div className={styles.actions}>
        <Link to="/signup" className={styles.primary}>
          はじめる
        </Link>
        <Link to="/login" className={styles.secondary}>
          ログイン
        </Link>
      </div>
    </section>

    <figure className={styles.sample}>
      <SampleMap className={styles.sampleMap} />
      <figcaption>例：今週のモヤモヤを、3つに分けて整えたマップ</figcaption>
    </figure>

    <section className={styles.section}>
      <h2>こんなときに</h2>
      <ul className={styles.scenes}>
        <li>やることが多すぎて、何から手をつければいいか分からない</li>
        <li>考えがぐるぐるして、同じところを回っている</li>
        <li>言いたいことはあるのに、うまく言葉にならない</li>
        <li>決めなきゃいけないのに、決めきれない</li>
      </ul>
    </section>

    <section className={styles.section}>
      <h2>使い方は、3つだけ</h2>
      <ol className={styles.steps}>
        <li>したいことに合わせて、形を選ぶ</li>
        <li>思いつくまま書く。空いているところには、問いかけがそっと出ます</li>
        <li>つなぎ直して、整える</li>
      </ol>
    </section>

    <section className={styles.section}>
      <h2>したいことで、形を選ぶ</h2>
      <div className={styles.types}>
        {TYPES.map((t) => (
          <div key={t.name} className={styles.type}>
            <h3>{t.want}</h3>
            <p>{t.how}</p>
            <p className={styles.typeName}>{t.name}</p>
          </div>
        ))}
      </div>
    </section>

    <section className={styles.features} aria-label="ほどマップの特長">
      <div className={styles.feature}>
        <h2>白紙でも、書き始められる</h2>
        <p>空いているところに「何があった？」「なぜそうなった？」のような問いかけが薄く出ます。慣れたら消せます。</p>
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

    <section className={styles.closing}>
      <Link to="/signup" className={styles.primary}>
        まずは1枚、書き出してみる
      </Link>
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
