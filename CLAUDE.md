# Instruções para agentes neste repositório

Backoffice do Squad QA. Leia `README.md` e `docs/arquitetura.md` antes de mudar algo.

- A API é PHP 8.1+ **sem Composer e sem dependências**: precisa rodar em hospedagem compartilhada da HostGator. Não introduza framework nem extensão fora de `curl`, `pdo_mysql`/`pdo_sqlite`, `zip`, `mbstring`.
- O front tem duas fontes de dados com o mesmo contrato (`web/src/api/tipos.ts`): `github.ts` (GitHub Pages, padrão) e a API PHP (`VITE_MODO=api`). Mudou o contrato, mude os três lados.
- O SQL precisa funcionar em MySQL (produção) e SQLite (local/CI). Mudou `schema.mysql.sql`, atualize `schema.sqlite.sql`.
- Segredos só no `api/.env` (fora do Git). O token do GitHub nunca vai para o front.
- O disparo de testes só aceita valores de `api/config/catalogo.php`: o workflow do `automation_qa` interpola o filtro no shell.
- Status na tela sempre com ícone + texto, nunca só cor. Cores e tokens em `web/src/estilos/global.css`.
- Antes de abrir PR: `npm run build` em `web/` e `php -l` nos arquivos PHP alterados (o CI roda os dois e um teste das rotas).
