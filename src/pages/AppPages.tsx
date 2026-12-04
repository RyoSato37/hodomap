// ログイン後の画面の仮置き。実装の順番（3〜5）で中身を作っていく
import { Link, useNavigate, useParams } from 'react-router-dom'
import { db } from '../lib/supabase'

/** S-03 トップ（マップ一覧）— 実装ステップ3で作る */
export const MapListPage = () => (
  <main className="page">
    <h1>マップ一覧</h1>
    <p className="sub">ここに一覧と「新しく作る」が入ります。</p>
    <nav>
      <Link to="/trash">ゴミ箱</Link>・<Link to="/settings">設定</Link>
    </nav>
  </main>
)

/** S-04 マップ画面 — 実装ステップ4で作る */
export const MapEditorPage = () => {
  const { mapId } = useParams()
  return (
    <main className="page">
      <Link to="/maps">← 一覧</Link>
      <h1>マップ</h1>
      <p className="sub">マップID: {mapId}</p>
    </main>
  )
}

/** S-05 ゴミ箱 — 実装ステップ5で作る */
export const TrashPage = () => (
  <main className="page">
    <Link to="/maps">← 一覧</Link>
    <h1>ゴミ箱</h1>
    <p className="sub">ゴミ箱は空です</p>
  </main>
)

/** S-06 設定 */
export const SettingsPage = () => {
  const navigate = useNavigate()
  const logout = async () => {
    await db().auth.signOut()
    navigate('/login', { replace: true })
  }
  return (
    <main className="page">
      <Link to="/maps">← 一覧</Link>
      <h1>設定</h1>
      <button type="button" className="secondary" onClick={logout}>
        ログアウト
      </button>
      <p className="sub">アカウント削除は実装ステップ5で追加します。</p>
    </main>
  )
}
