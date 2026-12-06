// アカウント削除（詳細設計書 7章）
// 画面からPOSTで呼ぶ。誰を消すかは、一緒に送られてくるログイン中の証明（トークン）から決める。
// 画面からidを受け取らないのが要点（受け取ると、他人のidを送られたときに消せてしまう）
//
// 必要な環境変数（Supabaseが自動で入れる）：SUPABASE_URL、SUPABASE_ANON_KEY、SUPABASE_SERVICE_ROLE_KEY
// service_roleキーはここ（サーバー側）だけで使う。画面のコードやGitHubには絶対に入れない
import { createClient } from 'npm:@supabase/supabase-js@2'

// 画面（ブラウザ）から呼べるようにするための決まりごと（CORS）
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' })

  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) return json(401, { error: 'unauthorized' })

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return json(500, { error: 'server misconfigured' })

  // 処理1：トークンで本人を確かめる。確かめられなければ401
  const asUser = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  })
  const { data: userData, error: userError } = await asUser.auth.getUser()
  if (userError || !userData.user) return json(401, { error: 'unauthorized' })

  // 処理2：管理用の接続で、その本人だけを消す。マップ・ノード・タグ・つなぎは連鎖で消える（処理3）
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })
  const { error: deleteError } = await admin.auth.admin.deleteUser(userData.user.id)
  if (deleteError) {
    console.error('deleteUser failed', deleteError.message)
    return json(500, { error: 'delete failed' })
  }

  return json(200, { ok: true })
})
