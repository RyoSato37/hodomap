import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'

/** ログイン状態。loadingの間はまだ分からない */
export const useSession = (): { session: Session | null; loading: boolean } => {
  const [session, setSession] = useState<Session | null>(null)
  // Supabase未設定なら確認するものがないので、最初からloading=false
  const [loading, setLoading] = useState(supabase !== null)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  return { session, loading }
}
