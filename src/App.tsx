// URLと画面の対応（詳細設計書 2章）
import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { isSupabaseConfigured } from './lib/supabase'
import { AuthGuard, GuestOnly } from './features/auth/AuthGuard'
import { LoginPage } from './features/auth/LoginPage'
import { ForgotPasswordPage, ResetPasswordPage } from './features/auth/PasswordResetPages'
import { LandingPage, LegalPage, NotFoundPage, SetupNeededPage } from './pages/StaticPages'
import { MapListPage } from './features/maps/MapListPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { TrashPage } from './features/trash/TrashPage'

// マップ画面はReact Flowなどで大きいので、開いたときに初めて読み込む（最初の表示を速くする）
const MapEditorPage = lazy(() =>
  import('./features/editor/MapEditorPage').then((m) => ({ default: m.MapEditorPage })),
)

const App = () => {
  if (!isSupabaseConfigured) return <SetupNeededPage />
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<GuestOnly><LandingPage /></GuestOnly>} />
        <Route path="/login" element={<GuestOnly><LoginPage mode="login" /></GuestOnly>} />
        <Route path="/signup" element={<GuestOnly><LoginPage mode="signup" /></GuestOnly>} />
        <Route path="/forgot-password" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
        {/* 再設定のメールのリンクから、ログインした状態で来る画面。門番は付けない */}
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/maps" element={<AuthGuard><MapListPage /></AuthGuard>} />
        <Route path="/maps/:mapId" element={<AuthGuard><Suspense fallback={null}><MapEditorPage /></Suspense></AuthGuard>} />
        <Route path="/trash" element={<AuthGuard><TrashPage /></AuthGuard>} />
        <Route path="/settings" element={<AuthGuard><SettingsPage /></AuthGuard>} />
        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
