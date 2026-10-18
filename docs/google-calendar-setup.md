# Conexão persistente do Google Agenda

O fluxo usa o modelo OAuth de código do Google. O navegador entrega um código de uso único; a Edge Function valida a sessão TUUDO, troca o código por tokens e grava apenas tokens criptografados. O token de acesso curto fica em memória no navegador e é renovado pelo servidor. A tabela `public.google_calendar_connections` é exclusiva do TUUDO, tem RLS habilitado e não concede acesso a `anon` ou `authenticated`.

## Infraestrutura já instalada

No projeto Supabase Tuudo `iqsuankjqwpklwvlnfgy`, a tabela `google_calendar_connections` está criada com RLS e a Edge Function `google-calendar` está ativa com verificação JWT obrigatória. O `VITE_GOOGLE_CLIENT_ID` público também está configurado nos ambientes development, preview e production do Vercel Tuudo. Não é necessário reaplicar essas etapas.

## Segredos necessários no Supabase Tuudo

No Google Cloud Console, abra **APIs e serviços → Credenciais**, selecione o cliente OAuth Web usado pelo TUUDO e copie o segredo do cliente. Não crie um cliente novo. O ID precisa ser o mesmo valor configurado como `VITE_GOOGLE_CLIENT_ID` no Vercel.

No projeto Supabase `iqsuankjqwpklwvlnfgy`, abra **Edge Functions → Secrets** e cadastre:

- `GOOGLE_CLIENT_ID`: o ID público do mesmo cliente OAuth Web usado no app.
- `GOOGLE_CLIENT_SECRET`: o segredo desse cliente OAuth. Mantenha-o somente nos segredos do Supabase.
- `GOOGLE_TOKEN_ENCRYPTION_KEY`: uma chave aleatória de 32 bytes codificada em Base64. No PowerShell, gere uma com:

```powershell
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
$rng.Dispose()
```

Copie o resultado diretamente para o segredo `GOOGLE_TOKEN_ENCRYPTION_KEY` no painel e não o envie por chat nem salve no repositório. Essa chave precisa permanecer estável; trocá-la exige que cada conta autorize a agenda novamente.

O cliente OAuth Web também precisa manter os domínios publicados do TUUDO em **Origens JavaScript autorizadas**. O fluxo usa a origem da página como `redirect_uri`, conforme o modelo popup do Google Identity Services.

Confirme que os três segredos estão salvos. O conector Supabase usado para a implantação não permite verificar sua presença sem expor valores; nunca copie segredos para o chat. Depois de publicar o cliente atualizado, entre no TUUDO e conecte a conta Google que contém seu calendário. Na primeira conexão do fluxo persistente, o Google pedirá consentimento para criar a autorização renovável. Depois disso, o TUUDO renova o acesso sem pedir reconexão a cada abertura ou expiração de token.
