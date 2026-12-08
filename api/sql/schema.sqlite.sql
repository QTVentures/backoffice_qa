-- SQLite, só para desenvolvimento local. Gerado a partir do schema.mysql.sql.

CREATE TABLE usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  papel VARCHAR(10) NOT NULL DEFAULT 'qa',
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ultimo_acesso DATETIME NULL
);

CREATE TABLE tentativas_login (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chave VARCHAR(190) NOT NULL,
  em DATETIME NOT NULL
);

CREATE TABLE apps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome VARCHAR(120) NOT NULL,
  url VARCHAR(255) NOT NULL,
  texto_esperado VARCHAR(255) NULL,
  limite_lento_ms INT NOT NULL DEFAULT 3000,
  ativo INTEGER NOT NULL DEFAULT 1,
  ordem INT NOT NULL DEFAULT 0
);

CREATE TABLE checagens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  app_id INT NOT NULL,
  em DATETIME NOT NULL,
  ok INTEGER NOT NULL,
  http_status INT NULL,
  latencia_ms INT NULL,
  erro VARCHAR(255) NULL
);

CREATE TABLE incidentes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  app_id INT NOT NULL,
  inicio DATETIME NOT NULL,
  fim DATETIME NULL,
  motivo VARCHAR(255) NOT NULL
);

-- Quem disparou cada execução pela tela (o GitHub só sabe que foi o token).
CREATE TABLE disparos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INT NOT NULL,
  filtro VARCHAR(255) NOT NULL,
  branch VARCHAR(120) NOT NULL,
  em DATETIME NOT NULL,
  run_id BIGINT NULL
);

-- Resumo e relatório de cada run, preenchidos pelo cron de sincronização.
CREATE TABLE execucoes (
  run_id BIGINT PRIMARY KEY,
  passou INT NULL,
  falhou INT NULL,
  instavel INT NULL,
  pulado INT NULL,
  relatorio_artifact_id BIGINT NULL,
  sincronizado_em DATETIME NOT NULL
);

CREATE INDEX idx_tentativas ON tentativas_login (chave, em);
CREATE INDEX idx_checagens ON checagens (app_id, em);
CREATE INDEX idx_incidentes ON incidentes (app_id, fim);
