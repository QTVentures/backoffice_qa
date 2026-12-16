# Login por e-mail e senha com Supabase (grátis, sem HostGator)

O site continua no GitHub Pages. O Supabase cuida das contas e guarda o token do GitHub, que deixa de ficar no navegador dos QAs.

```
Navegador (Pages) ── e-mail/senha ──> Supabase Auth (só @qtvgroup.com e @qtvholding.com)
        │                                   │ conta nasce "não aprovada"
        └── Edge Function "github" ─────────┘ confere se a conta foi aprovada
                  │ guarda o GITHUB_TOKEN e valida o que será executado
                  └──> GitHub Actions do automation_qa
```

Uptime e lista de casos são arquivos públicos do repositório e o navegador lê direto.

## Passo a passo (uma vez)

1. Crie um projeto em <https://supabase.com> (plano Free).
2. **SQL Editor**: cole e rode `supabase/schema.sql`. Ele cria a tabela de perfis e libera cadastro só para os domínios da empresa. Para incluir outro domínio, edite a lista no arquivo antes de rodar.
3. **Authentication → Providers → Email**: deixe ligado e **desligue "Confirm email"** (o plano Free envia poucos e-mails por hora; a aprovação do admin faz o papel da confirmação).
4. **Token do GitHub** (fine-grained, da conta que a equipe usa para isso): acesso ao `automation_qa` com *Actions: Read and write* e *Contents: Read-only*, e ao `backoffice_qa` com *Contents: Read-only*.
5. **Edge Function** (precisa do [Supabase CLI](https://supabase.com/docs/guides/cli)):
   ```
   supabase login
   supabase link --project-ref <ref do projeto>
   supabase secrets set GITHUB_TOKEN=<o token do passo 4>   # só o valor, sem aspas, espaço ou texto extra
   supabase functions deploy github
   ```
6. No GitHub, em **Settings → Secrets and variables → Actions → Variables** do `backoffice_qa`, crie `SUPABASE_URL` (Project Settings → API → Project URL) e `SUPABASE_ANON_KEY` (a chave *anon public*). Rode o workflow **Deploy (GitHub Pages)**.
7. Crie a sua conta na tela de login e aprove-se como admin no SQL Editor:
   ```sql
   update public.perfis set aprovado = true, papel = 'admin' where email = 'voce@qtvgroup.com';
   ```

## Dia a dia

- QA novo: clica em **Criar conta com e-mail da empresa**, e o admin aprova:
  `update public.perfis set aprovado = true where email = 'pessoa@qtvgroup.com';`
  (também dá para editar a coluna `aprovado` em **Table Editor → perfis**).
- Tirar o acesso: `update public.perfis set aprovado = false where email = '...';`
- Esqueceu a senha: **Authentication → Users** permite redefinir.

## Limites do plano gratuito

- O projeto pausa após 1 semana sem nenhum acesso; basta retomar no painel.
- Sem as variáveis `SUPABASE_*`, o site volta a usar o login por token do GitHub.
