# Arquitetura do Testa Aí (backoffice do Squad QA)

Proposta para discutir antes de seguir. O que está no repositório hoje já segue esta proposta, mas tudo aqui pode mudar.

## Resumo em uma frase

A HostGator serve a tela e uma API pequena em PHP. Os testes continuam rodando no **GitHub Actions** do `automation_qa`. O backoffice só dispara o workflow pela API do GitHub e lê o resultado.

```
                 navegador do QA
                        │  HTTPS (cookie de sessão)
                        ▼
 ┌───────────────── HostGator (domínio próprio) ─────────────────┐
 │  public_html/          → front React (arquivos estáticos)     │
 │  public_html/api/      → index.php (API)                       │
 │  ~/backoffice_api/     → código PHP, .env, relatórios baixados │
 │  MySQL do cPanel       → usuários, checagens, incidentes       │
 │  Cron do cPanel (5min) → checa uptime + sincroniza execuções   │
 └───────────────┬──────────────────────────────┬────────────────┘
                 │ API REST (token só no server)│ HTTP GET
                 ▼                              ▼
   GitHub Actions (automation_qa)     brcpix.to, banking.globaldex.io,
   workflow e2e.yml                   n2.market, Verticos...
   - workflow_dispatch (grep)
   - artifacts: relatório HTML + JSON
```

## Por que não rodar Node/Playwright na HostGator

- **Hospedagem compartilhada** (Plano P/M/Turbo) tem configuração padrão, sem root. Não dá para instalar o Chromium e as dependências do sistema que o Playwright precisa, e processos longos são derrubados. O que funciona sempre é **PHP + MySQL + cron**.
- **VPS/dedicado** da HostGator daria root, mas aí a manutenção do servidor (memória, disco, atualização) fica com o time, e o regressivo concorreria com a própria API.
- O `automation_qa` **já roda no Actions** com os secrets dos produtos, relatório e JSON como artifacts. Repetir isso em outro lugar duplicaria credenciais.

Por isso a escolha é: **API em PHP**, que roda em qualquer plano da HostGator, e **testes no GitHub Actions**. Se um dia o plano virar VPS, dá para trocar a API por Node sem mexer no front (o contrato está em `web/src/api/tipos.ts`).

> Alternativa considerada: front estático na HostGator e API serverless (Cloudflare Workers / Vercel). Funciona, mas espalha a infraestrutura em dois provedores. Fica como plano B se o PHP da hospedagem limitar algo.

## Por que o front não chama o GitHub direto

Para disparar o workflow é preciso um token com permissão de escrita no Actions. Se ele estivesse no JavaScript, qualquer pessoa que abrisse a página poderia copiá-lo. O token fica no `.env` do servidor, e o front só fala com a nossa API, que exige login.

## Uptime

- **Cron do cPanel a cada 5 minutos** roda `api/cron/a-cada-5-minutos.php`, que faz um GET em cada app em paralelo (timeout 15s) e grava status HTTP e tempo de resposta.
- **Fora do ar** = erro de rede, HTTP ≥ 400 ou (opcional) a página não contém o texto esperado. **Lento** = respondeu acima do limite do app (padrão 3s).
- **Incidente** abre depois de **2 falhas seguidas** (evita alarme por uma falha isolada) e fecha na primeira checagem boa.
- **Alerta** na abertura e no fechamento: e-mail (pelo `mail()` da hospedagem) e/ou webhook de Slack, Discord ou Google Chat.
- **Histórico** de 90 dias; a tela mostra barras por dia (30 dias), latência (6h/24h/7 dias) e lista de incidentes.

Limitação conhecida: se a própria HostGator cair, o cron para junto e ninguém é avisado. A tela mostra "Sem dados" quando a última checagem tem mais de 20 minutos, mas para alerta de verdade nesse caso vale ligar **um monitor externo gratuito** (UptimeRobot ou Better Stack) apontando para `https://<dominio>/api/saude`.

## Execuções de teste

- **Disparar**: a tela oferece produto (Todos, BrcPix, GlobalDex), suíte (`@smoke`, `@regressivo`, `@stage`) e branch. A API monta o filtro e chama `POST /actions/workflows/e2e.yml/dispatches` com `inputs.grep`. Produto + suíte vira `(?=.*@brcpix)(?=.*@smoke)`, que o Playwright entende como "as duas tags".
- **Só valores do catálogo** (`api/config/catalogo.php`) são aceitos. O workflow interpola o `grep` direto no shell, então texto livre seria injeção de comando no CI.
- **Acompanhar**: a lista vem de `GET /actions/workflows/e2e.yml/runs` (cache de 10s) e a tela atualiza sozinha a cada 15s. O GitHub não diz quem disparou pela tela (para ele é sempre o dono do token), então a API grava cada disparo e liga ao run pelo horário e branch.
- **Resultado**: o cron baixa o artifact `resultado-json` de cada run concluído e guarda passou/falhou/instável/pulado.
- **Relatório**: ao clicar, a API baixa o artifact `relatorio-playwright`, extrai fora do `public_html` e serve **atrás do login**. O relatório tem prints e vídeos das telas logadas dos produtos, por isso não vai para o GitHub Pages.

## Login dos QAs

Login único do Squad QA, com **uma conta por pessoa** (e-mail + senha) no mesmo backoffice:

- Dá para saber quem disparou cada execução e desligar alguém sem trocar a senha de todo mundo.
- Senha com `password_hash` (bcrypt), sessão em cookie `HttpOnly` + `Secure` + `SameSite=Strict`, expira após 8h parado.
- 5 tentativas erradas em 15 minutos bloqueiam aquele e-mail naquele IP.
- Toda escrita exige o cabeçalho `X-Requested-With: backoffice-qa` (proteção contra CSRF junto com o SameSite).
- Contas criadas por linha de comando: `php bin/criar-usuario.php "Nome" email [qa|admin]`. Não há cadastro aberto.

Evolução possível: "Entrar com Google" restrito ao domínio da empresa. Fica para depois da V1, porque exige criar um app OAuth no Google Cloud.

## O que entra na V1

| Entra | Fica para depois |
| -- | -- |
| Login com conta por QA | Login com Google |
| Uptime dos apps com histórico, incidentes e alerta (e-mail/webhook) | Tela para cadastrar apps (hoje é SQL) |
| Disparar teste por produto/suíte/branch | Agendar execuções pela tela |
| Lista de execuções com status, resultado e duração | Gráfico de tendência de falhas por caso |
| Relatório do Playwright atrás do login | Comparar duas execuções |
| Deploy manual pelo Gerenciador de Arquivos/FTP | Deploy automático pelo GitHub Actions |

## Riscos e pendências

1. **Repositórios públicos.** `automation_qa` e `backoffice_qa` estão públicos no GitHub. Em repositório público, qualquer pessoa logada no GitHub pode baixar os artifacts, inclusive o relatório com vídeos e prints das contas de teste. Recomendo deixar o `automation_qa` privado.
2. **Tamanho do relatório.** O último relatório tem ~450 MB (vídeos das falhas). Na hospedagem compartilhada isso pesa em disco e em tempo de download. Sugestões: guardar só os últimos N relatórios, e no `automation_qa` gravar vídeo só no `stage` ou baixar a resolução.
3. **`workflow_dispatch` só existe no PR #1** do `automation_qa` (branch `feature/globaldex-fluxos-p0`). Até ele ir para `main`, o disparo pela tela em `main`/`develop` volta erro do GitHub.
4. **URL do Verticos** e das "outras" aplicações: falta a lista para cadastrar.
5. **Plano da HostGator**: confirmar que o plano escolhido tem PHP 8.1+, MySQL, cron a cada 5 min e SSL (os planos de hospedagem de sites atuais têm).
6. **Sugestão para o `automation_qa`**: adicionar `run-name` no `e2e.yml` com o filtro usado, para o nome do run no GitHub já mostrar o que rodou.
