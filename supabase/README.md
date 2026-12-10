# Configuração do Supabase

1. Crie um projeto Supabase e execute `migrations/0001_initial_schema.sql` no SQL Editor.
2. Em Authentication, habilite Email + Password e crie sua conta de administrador.
3. Execute o comando SQL comentado no fim da migration para marcar seu e-mail como `role='admin'` e `active=true`.
4. Em Project Settings → API, copie Project URL e anon/public key para o arquivo local `.env` (use `.env.example` como modelo).
5. Configure os secrets das Edge Functions:
   - `CLOUDFLARE_ACCOUNT_ID`
   - `CLOUDFLARE_API_TOKEN` (permissões Stream: Edit)
   - `CLOUDFLARE_CUSTOMER_CODE` (subdomínio customer-... da sua conta Stream)
6. Publique as funções `create-playback-token` e `create-stream-upload`.

Nunca coloque service-role keys ou tokens Cloudflare em variáveis `VITE_*`, no frontend ou no GitHub.