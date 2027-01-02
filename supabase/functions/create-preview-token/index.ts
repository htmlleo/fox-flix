import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { videoId } = await req.json()
    if (typeof videoId !== 'string' || !/^[a-f0-9]{32}$/i.test(videoId)) throw new Error('ID da prévia inválido')
    const account = Deno.env.get('CLOUDFLARE_ACCOUNT_ID')
    const token = Deno.env.get('CLOUDFLARE_API_TOKEN')
    const customerCode = Deno.env.get('CLOUDFLARE_CUSTOMER_CODE')
    if (!account || !token || !customerCode) throw new Error('Cloudflare Stream ainda não foi configurado')
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/stream/${videoId}/token`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 900 }),
    })
    const result = await response.json()
    if (!response.ok || !result.success) throw new Error('Falha ao gerar token da prévia')
    return new Response(JSON.stringify({ token: result.result.token, customerCode }), { headers: { ...cors, 'Content-Type': 'application/json' } })
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Erro interno' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } })
  }
})
