import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const auth = req.headers.get('Authorization')
    if (!auth) return new Response(JSON.stringify({ error: 'Não autenticado' }), { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } })
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } })
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return new Response(JSON.stringify({ error: 'Sessão inválida' }), { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } })
    const { data: profile } = await supabase.from('profiles').select('active').eq('id', user.id).single()
    if (!profile?.active) return new Response(JSON.stringify({ error: 'Acesso não autorizado' }), { status: 403, headers: { ...cors, 'Content-Type': 'application/json' } })
    const { videoId } = await req.json()
    if (typeof videoId !== 'string' || !/^[a-f0-9]{32}$/i.test(videoId)) throw new Error('ID de vídeo inválido')
    const account = Deno.env.get('CLOUDFLARE_ACCOUNT_ID')
    const token = Deno.env.get('CLOUDFLARE_API_TOKEN')
    const customerCode = Deno.env.get('CLOUDFLARE_CUSTOMER_CODE')
    if (!account || !token || !customerCode) throw new Error('Cloudflare Stream ainda não foi configurado')
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/stream/${videoId}/token`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ exp: Math.floor(Date.now()/1000) + 3600 }) })
    const result = await response.json()
    if (!response.ok || !result.success) throw new Error('Falha ao gerar token de reprodução')
    return new Response(JSON.stringify({ token: result.result.token, customerCode }), { headers: { ...cors, 'Content-Type': 'application/json' } })
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Erro interno' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } })
  }
})