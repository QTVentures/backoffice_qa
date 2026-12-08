# Deploy na HostGator (cPanel)

Passo a passo para o primeiro deploy. Supõe usuário cPanel `USUARIO` e domínio `DOMINIO`.

## 1. Banco

1. cPanel → **Bancos de dados MySQL**: crie o banco `USUARIO_backoffice` e um usuário com todos os privilégios nele.
2. **phpMyAdmin** → selecione o banco → **SQL**: cole `api/sql/schema.mysql.sql` e depois `api/sql/apps.sql` (ajuste as URLs).

## 2. API

1. Envie a pasta `api/` para **fora** do `public_html`, por exemplo `/home/USUARIO/backoffice_api/` (Gerenciador de Arquivos ou FTP).
2. Copie `.env.example` para `.env` nessa pasta e preencha:
   - `DB_DSN=mysql:host=localhost;dbname=USUARIO_backoffice;charset=utf8mb4`, `DB_USUARIO`, `DB_SENHA`
   - `GITHUB_TOKEN`: token *fine-grained* só no `automation_qa`, com **Actions: Read and write** e **Contents: Read**
   - `ALERTA_EMAILS` e/ou `ALERTA_WEBHOOK_URL`
3. Crie `public_html/api/` com dois arquivos:
   - `.htaccess` igual a `api/public/.htaccess`
   - `index.php` com:
     ```php
     <?php
     putenv('BACKOFFICE_API_RAIZ=/home/USUARIO/backoffice_api');
     require '/home/USUARIO/backoffice_api/public/index.php';
     ```
4. cPanel → **Selecionar versão do PHP**: 8.1 ou mais nova, com as extensões `curl`, `pdo_mysql`, `zip` e `mbstring` ligadas.

## 3. Primeiro usuário

Pelo **Terminal** do cPanel (ou SSH):

```bash
cd ~/backoffice_api
php bin/criar-usuario.php "Seu Nome" voce@empresa.com admin
```

Sem terminal no plano: rode o comando localmente apontando o `.env` para o MySQL remoto (cPanel → **MySQL remoto** libera o seu IP), ou peça para quem tiver acesso.

## 4. Cron

cPanel → **Trabalhos Cron** → a cada 5 minutos:

```
/usr/local/bin/php /home/USUARIO/backoffice_api/cron/a-cada-5-minutos.php >/dev/null 2>&1
```

## 5. Front

```bash
cd web && npm ci && npm run build
```

Envie o conteúdo de `web/dist/` (inclusive o `.htaccess`) para `public_html/`, sem apagar a pasta `public_html/api/`.

## 6. SSL e conferência

- cPanel → **SSL/TLS Status**: confirme o certificado (AutoSSL) do domínio. O cookie de sessão só funciona em HTTPS.
- Abra `https://DOMINIO/api/saude`: deve responder `{"ok":true}`.
- Entre com o usuário criado e confira as três telas.
