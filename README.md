# FOX FLIX

Plataforma privada de streaming para compartilhar filmes e vídeos próprios, licenciados ou de domínio público com pessoas autorizadas.

## Stack
- React + TypeScript + Vite
- Supabase Auth + PostgreSQL + Row Level Security
- Supabase Edge Functions para operações privilegiadas
- Cloudflare Stream para armazenamento e reprodução de vídeo privado
- GitHub para versionamento do código (nunca para hospedar os arquivos de vídeo)

## O que já está no repositório
- Interface responsiva inicial com catálogo, busca, filtros e detalhes dos títulos.
- Login por e-mail e senha via Supabase.
- Painel administrativo para cadastrar filmes e enviar arquivos de vídeo de até 200 MB diretamente ao Cloudflare Stream.
- Migration SQL com perfis, papéis, aprovação de membros e políticas RLS.
- Edge Functions para criar links de upload direto e tokens de reprodução privados.
- Dados de demonstração apenas para visualizar o layout antes da configuração do banco.

## Configuração local
1. Instale Node.js LTS.
2. Clone este repositório e execute `npm install`.
3. Copie `.env.example` para `.env` e preencha a URL e a chave pública do Supabase.
4. Siga [supabase/README.md](supabase/README.md) para criar as tabelas, promover sua conta a administradora, convidar membros e configurar os secrets.
5. Execute `npm run dev` para iniciar o ambiente local e `npm run build` para validar a compilação.

O painel administrativo permite enviar o vídeo junto com os metadados. O upload de até 200 MB é enviado diretamente ao Cloudflare Stream; o navegador não envia o arquivo ao Supabase nem ao GitHub.

## Segurança
O catálogo real exige login e perfil ativo. Somente administradores podem cadastrar títulos e solicitar uploads. Os vídeos usam URLs assinadas e os tokens Cloudflare ficam exclusivamente nas Edge Functions. Não exponha chaves service-role nem tokens privados no navegador.

## Etapas seguintes
- Evoluir o upload para arquivos grandes via protocolo TUS e acompanhar o processamento dos vídeos.
- Adicionar aprovação/convite de membros e gerenciamento de usuários.
- Implementar player integrado, progresso de reprodução, listas e recomendações.
- Integrar o agente FOX AI para auxiliar na criação de sinopses, tags e organização do catálogo.

**Importante:** publique apenas conteúdo próprio, licenciado ou de domínio público. O FOX FLIX não deve ser usado para distribuir cópias não autorizadas.
