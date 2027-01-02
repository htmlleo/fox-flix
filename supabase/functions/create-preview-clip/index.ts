const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, cf-webhook-auth', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const webhookSecret = Deno.env.get('CLOUDFLARE_WEBHOOK_SECRET')
    if (webhookSecret && req.headers.get('cf-webhook-auth') !== webhookSecret) {
      return new Response(JSON.stringify({ error: 'Webhook inválido' }), { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } })
    }
    const payload = await req.json()
    const videoId = payload.uid || payload.video?.uid || payload.data?.uid
    const eventType = payload.type || payload.event || ''
    if (!videoId || (eventType && eventType !== 'video.ready' && eventType !== 'video.upload.complete')) {
      return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, 'Content-Type': 'application/json' } })
    }
    const account = Deno.env.get('CLOUDFLARE_ACCOUNT_ID')
    const token = Deno.env.get('CLOUDFLARE_API_TOKEN')
    if (!account || !token) throw new Error('Cloudflare Stream ainda não foi configurado')
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/stream/clip`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clippedFromVideoUID: videoId,
        startTimeSeconds: 0,
        endTimeSeconds: 30,
        meta: { name: `${videoId}-preview-30s` },
      }),
    })
    const result = await response.json()
    if (!response.ok || !result.success || !result.result?.uid) throw new Error(`Falha ao criar prévia: ${JSON.stringify(result)}`)
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !serviceRoleKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY não configurada')
    const updateResponse = await fetch(`${supabaseUrl}/rest/v1/movies?cloudflare_video_id=eq.${videoId}`, {
      method: 'PATCH',
      headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ preview_video_id: result.result.uid }),
    })
    if (!updateResponse.ok) throw new Error(`Falha ao salvar prévia: ${await updateResponse.text()}`)
    return new Response(JSON.stringify({ ok: true, previewVideoId: result.result.uid }), { headers: { ...cors, 'Content-Type': 'application/json' } })
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Erro interno' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } })
  }
})
