import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useSession } from './useSession'

/** ログインが必要な画面の門番。未ログインなら /login へ（詳細設計書 2章） */
export const AuthGuard = ({ children }: { children: ReactNode }) => {
  const { session, loading } = useSession()
  const location = useLocation()
  if (loading) return null
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

/** ログイン済みなら来なくていい画面（紹介ページ・ログイン画面）用。ログイン済みなら /maps へ */
export const GuestOnly = ({ children }: { children: ReactNode }) => {
  const { session, loading } = useSession()
  if (loading) return null
  if (session) return <Navigate to="/maps" replace />
  return <>{children}</>
}
