# Configuração do Supabase

1. Crie um projeto Supabase.
2. Abra o SQL Editor e execute o arquivo `migrations/0001_initial_schema.sql`.
3. Em Authentication → Providers, habilite Email.
4. Em Authentication → Users, convide seu próprio e-mail ou crie sua conta.
5. Copie o UUID/e-mail da conta e execute o SQL comentado no fim da migration para definir `role='admin'` e `active=true`.
6. Para cada pessoa autorizada, envie um convite em Authentication → Users. Depois que a pessoa aceitar, autorize o perfil com:
   `update public.profiles set active=true where email='EMAIL_DA_PESSOA';`
7. Em Project Settings → API, copie Project URL e anon/public key para o arquivo local `.env` (use `.env.example` como modelo).
8. Instale a Supabase CLI e faça login; vincule o projeto com `supabase link --project-ref SEU_PROJECT_REF`.
9. Configure os secrets das Edge Functions:
   ```sh
   supabase secrets set CLOUDFLARE_ACCOUNT_ID=SEU_ACCOUNT_ID
   supabase secrets set CLOUDFLARE_API_TOKEN=SEU_TOKEN_STREAM
   supabase secrets set CLOUDFLARE_CUSTOMER_CODE=SEU_CUSTOMER_CODE
   ```
10. Publique as funções:
   ```sh
   supabase functions deploy create-stream-upload
   supabase functions deploy create-playback-token
   ```

## Cloudflare Stream

- Ative o Cloudflare Stream na sua conta.
- Gere um API Token com permissão de edição do Stream.
- Use o Account ID e o código do subdomínio de reprodução da sua conta.
- Os vídeos são enviados diretamente para o Cloudflare Stream com URL de upload temporária.
- A versão inicial aceita uploads diretos de até 200 MB. Para arquivos maiores, será implementado o protocolo TUS.

## Segurança

Nunca coloque service-role keys ou tokens privados Cloudflare em variáveis `VITE_*`, no frontend ou no GitHub. Os segredos ficam somente no Supabase Edge Functions Secrets. O catálogo publicado é visível apenas para perfis autenticados e ativos; somente administradores podem cadastrar e enviar vídeos.
