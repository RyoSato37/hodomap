// ログイン後の画面の仮置き。実装の順番で中身を作っていく（トップ画面は features/maps、マップ画面は features/editor、ゴミ箱は features/trash へ移動済み）
import { Link, useNavigate } from 'react-router-dom'
import { db } from '../lib/supabase'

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
