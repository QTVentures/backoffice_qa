# Testa Aí

**Testa Aí** é o backoffice do **Squad QA**: uptime das aplicações com histórico e alerta, e disparo/acompanhamento dos testes E2E do [`automation_qa`](https://github.com/qtventures/automation_qa) pela tela, com o relatório do Playwright.

- **Hoje no ar pelo GitHub Pages**: o front fala direto com a API do GitHub (token de cada QA) e o uptime roda num workflow agendado. Veja [`docs/github-pages.md`](docs/github-pages.md).
- **Login por e-mail e senha, sem servidor pago**: Supabase gratuito guarda as contas e o token do GitHub. Veja [`docs/supabase.md`](docs/supabase.md).
- Arquitetura completa (com a API PHP para a HostGator) e escopo da V1: [`docs/arquitetura.md`](docs/arquitetura.md)
- Deploy na HostGator: [`docs/deploy-hostgator.md`](docs/deploy-hostgator.md)

## Estrutura

```
web/                    front (React + TypeScript + Vite), vira arquivos estáticos (Pages ou public_html)
├── src/config/         modo (github | api), repositórios e catálogo de suítes
├── src/api/github.ts   fonte de dados direto da API do GitHub (modo github)
├── src/api/            cliente da API, tipos (contrato) e sessão
├── src/componentes/    layout, selos de status, barras de uptime, gráfico de latência
├── src/paginas/        Login, Visão geral, Uptime, Execuções
└── src/estilos/        tema escuro (tokens de cor em :root)

monitor/                checagem de uptime rodada pelo workflow Uptime (apps.json + verificar.mjs)
api/                    API em PHP 8.1+ sem dependências (roda em qualquer plano da HostGator)
├── public/index.php    rotas /api/*
├── src/                Auth, Uptime, Checagem, Execucoes, GitHub, Alertas, Db, Config
├── cron/               a-cada-5-minutos.php: checa uptime e sincroniza execuções
├── bin/                criar-banco, criar-usuario, dados-demo (só SQLite)
├── config/catalogo.php produtos, suítes e branches que a tela oferece
└── sql/                schema MySQL (produção), SQLite (local) e apps monitorados
```

## Rodar local

Precisa de Node 20+ e PHP 8.1+ (com `pdo_sqlite`, `curl`, `zip`).

```bash
# API
cd api
cp .env.example .env            # troque COOKIE_SEGURO=0 para rodar em http
php bin/criar-banco.php         # SQLite em api/dados/
php bin/dados-demo.php          # 30 dias de checagens simuladas, para ver as telas
php bin/criar-usuario.php "Seu Nome" voce@exemplo.test admin
php -S localhost:8080 -t public public/index.php

# Front (outro terminal)
cd web
npm install
VITE_MODO=api npm run dev       # http://localhost:5173, /api vai para o PHP
npm run dev                     # modo GitHub: entra com token e lê o automation_qa de verdade
```

Para ver execuções reais, coloque um `GITHUB_TOKEN` no `api/.env` (fine-grained, só no `automation_qa`, Actions: read and write). Para rodar uma checagem de uptime de verdade: `php cron/a-cada-5-minutos.php`.

## Rotas da API

| Método | Rota | O que faz |
| -- | -- | -- |
| POST | `/api/auth/entrar` | login (e-mail + senha) |
| POST | `/api/auth/sair` | encerra a sessão |
| GET | `/api/auth/eu` | usuário logado |
| GET | `/api/apps` | apps com status, uptime 24h/30d e barras de 30 dias |
| GET | `/api/apps/{id}/latencia?horas=24` | série de tempo de resposta |
| GET | `/api/incidentes` | quedas dos últimos 30 dias e as abertas |
| GET | `/api/catalogo` | produtos, suítes e branches para disparo |
| GET | `/api/execucoes` | runs do workflow E2E com resumo |
| POST | `/api/execucoes` | dispara o workflow (`{produto, tags[], caso, branch}`) |
| GET | `/api/execucoes/{id}/relatorio/` | relatório HTML do Playwright (atrás do login) |
| GET | `/api/saude` | para monitor externo |

Toda rota, exceto login e saúde, exige sessão. Todo `POST` exige o cabeçalho `X-Requested-With: backoffice-qa`.

## Fluxo de branches (git flow)

- `main`: o que está em produção na HostGator. Só recebe merge de `develop` (ou `hotfix/*`).
- `develop`: integração. Toda branch de trabalho sai daqui e volta por PR.
- Branches de trabalho (`feature/*`, `fix/*`): uma por assunto, PR para `develop`.
