// URLと画面の対応（詳細設計書 2章）
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { isSupabaseConfigured } from './lib/supabase'
import { AuthGuard, GuestOnly } from './features/auth/AuthGuard'
import { LoginPage } from './features/auth/LoginPage'
import { LandingPage, LegalPage, NotFoundPage, SetupNeededPage } from './pages/StaticPages'
import { MapListPage } from './features/maps/MapListPage'
import { MapEditorPage, SettingsPage, TrashPage } from './pages/AppPages'

const App = () => {
  if (!isSupabaseConfigured) return <SetupNeededPage />
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<GuestOnly><LandingPage /></GuestOnly>} />
        <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
        <Route path="/maps" element={<AuthGuard><MapListPage /></AuthGuard>} />
        <Route path="/maps/:mapId" element={<AuthGuard><MapEditorPage /></AuthGuard>} />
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
