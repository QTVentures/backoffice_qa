# Testa Aí no GitHub Pages

Enquanto a HostGator não está pronta, o Testa Aí roda só com GitHub: sem servidor nosso.

```
navegador do QA ──(token do próprio QA)──▶ API do GitHub
   │                                        ├─ automation_qa: runs do e2e.yml, branches, disparo
   │                                        └─ backoffice_qa: uptime.json no branch dados-uptime
   └─ front estático no GitHub Pages (deploy-pages.yml, a cada merge na main)

workflow Uptime (backoffice_qa, a cada 5 min) ─▶ checa monitor/apps.json ─▶ grava dados-uptime/uptime.json
```

## Login

Cada QA entra com um **token fine-grained do GitHub** (o passo a passo aparece na tela de login):

- Resource owner **QTVentures**, acesso só a `automation_qa` e `backoffice_qa`.
- Permissões **Actions: Read and write** e **Contents: Read-only**.
- O app confere o token em `/user` e exige permissão de escrita no `automation_qa`. Sem isso, não entra.
- O token fica só no navegador (localStorage com "Lembrar", senão sessionStorage) e só vai para `api.github.com`. "Sair" apaga.

Se a organização exigir aprovação de tokens fine-grained, um admin aprova em *Settings > Personal access tokens > Pending requests* da QTVentures.

## O que muda em relação à API PHP

| Recurso | Pages (agora) | HostGator + PHP (depois) |
| -- | -- | -- |
| Login | token do GitHub de cada QA | e-mail e senha |
| Quem disparou | login do GitHub de quem disparou | nome do QA |
| Filtro da execução | lido do nome do run (`run-name` do e2e.yml) | gravado no banco |
| Lista de casos | `casos.json` no branch `dados-casos`, lido direto | o cron baixa o mesmo arquivo para `api/dados/casos.json` |
| Passou/falhou por teste | não (o navegador não baixa artifacts do GitHub por CORS) | sim |
| Relatório do Playwright | link para os artifacts no run do GitHub | abre dentro do Testa Aí |
| Uptime | workflow a cada 5 min (o GitHub pode atrasar) | cron do cPanel |
| Alerta de queda | webhook (secret `ALERTA_WEBHOOK_URL`) | e-mail e/ou webhook |

O front é o mesmo; o modo vem de `VITE_MODO` no build.

## Execuções: produto e casos de teste

A tela de Execuções tem um item de menu por produto (BrcPix, GlobalDex, Verticos), com a lista dos casos de teste dele. Cada caso tem o botão **Rodar**, e **Rodar todos** roda o produto inteiro, ou só os casos do **Tipo de teste** (caminhos críticos, regressivo...) e do **Módulo** (Pix, Boleto...) escolhidos. O que já rodou fica na tela **Histórico**. Os nomes amigáveis das tags estão em `web/src/config/rotulos.ts`.

- A lista vem do workflow **Casos de teste** (`casos.yml`): a cada 3 horas ele faz `playwright test --list` no automation_qa (branch `develop`) e grava `casos.json` no branch `dados-casos`. Nenhum teste roda nessa etapa. Para atualizar na hora, rode o workflow em Actions.
- Um caso roda com o título completo dele no `--grep` (escapado como regex). Produto inteiro roda com a tag do produto.
- Se o automation_qa virar privado, crie o secret `AUTOMATION_QA_TOKEN` (Contents: Read) no backoffice_qa para o workflow conseguir clonar.

## Configuração (uma vez)

1. **Pages**: *Settings > Pages > Build and deployment > Source*: **GitHub Actions**.
2. **Alerta (opcional)**: *Settings > Secrets and variables > Actions*: secret `ALERTA_WEBHOOK_URL` (Slack ou Discord) e, para Discord, a variável `ALERTA_WEBHOOK_TIPO=discord`.
3. **Apps monitorados**: `monitor/apps.json`. O `id` é a chave do histórico; não troque depois de criado.

O deploy e o agendamento do uptime rodam a partir da `main`, então só começam depois do merge `develop → main`.

## Limites conhecidos

- O agendamento do GitHub Actions atrasa em horários de pico. A tela mostra "Sem dados" se a última checagem tiver mais de 45 minutos.
- Em repositório público, o GitHub desliga workflows agendados depois de 60 dias sem atividade no repositório. Um commit qualquer reativa.
- O site do Pages é público (a página de login qualquer um abre), mas nenhum dado aparece sem um token com acesso ao `automation_qa`. O `uptime.json` fica num branch de um repositório público, então o histórico de uptime é legível por qualquer um.
