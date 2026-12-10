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
    const { data: profile } = await supabase.from('profiles').select('role,active').eq('id', user.id).single()
    if (!profile?.active || profile.role !== 'admin') return new Response(JSON.stringify({ error: 'Somente administradores podem enviar vídeos' }), { status: 403, headers: { ...cors, 'Content-Type': 'application/json' } })
    const { name, maxDurationSeconds } = await req.json()
    if (typeof name !== 'string' || !name.trim()) throw new Error('Informe o nome do vídeo')
    const account = Deno.env.get('CLOUDFLARE_ACCOUNT_ID')
    const token = Deno.env.get('CLOUDFLARE_API_TOKEN')
    if (!account || !token) throw new Error('Cloudflare Stream ainda não foi configurado')
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/stream/direct_upload`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ maxDurationSeconds: Math.min(Math.max(Number(maxDurationSeconds)||3600, 60), 21600), meta: { name: name.trim(), uploadedBy: user.id }, requireSignedURLs: true }) })
    const result = await response.json()
    if (!response.ok || !result.success) throw new Error('Não foi possível criar o link de upload')
    return new Response(JSON.stringify({ uploadURL: result.result.uploadURL, videoId: result.result.uid }), { headers: { ...cors, 'Content-Type': 'application/json' } })
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Erro interno' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } })
  }
})