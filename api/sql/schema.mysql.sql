-- MySQL 5.7+/MariaDB 10.3+ (o que o cPanel da HostGator oferece). Rode uma vez no phpMyAdmin.

CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  papel VARCHAR(10) NOT NULL DEFAULT 'qa',
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ultimo_acesso DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE tentativas_login (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chave VARCHAR(190) NOT NULL,
  em DATETIME NOT NULL,
  INDEX idx_tentativas (chave, em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE apps (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  url VARCHAR(255) NOT NULL,
  texto_esperado VARCHAR(255) NULL,
  limite_lento_ms INT NOT NULL DEFAULT 3000,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  ordem INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE checagens (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  em DATETIME NOT NULL,
  ok TINYINT(1) NOT NULL,
  http_status INT NULL,
  latencia_ms INT NULL,
  erro VARCHAR(255) NULL,
  INDEX idx_checagens (app_id, em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE incidentes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  inicio DATETIME NOT NULL,
  fim DATETIME NULL,
  motivo VARCHAR(255) NOT NULL,
  INDEX idx_incidentes (app_id, fim)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Quem disparou cada execução pela tela (o GitHub só sabe que foi o token).
CREATE TABLE disparos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  filtro VARCHAR(255) NOT NULL,
  branch VARCHAR(120) NOT NULL,
  em DATETIME NOT NULL,
  run_id BIGINT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Resumo e relatório de cada run, preenchidos pelo cron de sincronização.
CREATE TABLE execucoes (
  run_id BIGINT PRIMARY KEY,
  passou INT NULL,
  falhou INT NULL,
  instavel INT NULL,
  pulado INT NULL,
  relatorio_artifact_id BIGINT NULL,
  sincronizado_em DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
