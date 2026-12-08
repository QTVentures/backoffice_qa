<?php
declare(strict_types=1);

// Cadastra (ou troca a senha de) um QA. A senha é pedida no terminal e não fica no histórico.
//   php bin/criar-usuario.php "Nome Sobrenome" email@empresa.com [qa|admin]
if (PHP_SAPI !== 'cli') exit("Só pela linha de comando.\n");
require dirname(__DIR__) . '/src/bootstrap.php';

use Backoffice\Db;

[, $nome, $email, $papel] = $argv + [null, null, null, 'qa'];
if (!$nome || !$email || !filter_var($email, FILTER_VALIDATE_EMAIL) || !in_array($papel, ['qa', 'admin'], true)) {
    exit("Uso: php bin/criar-usuario.php \"Nome\" email@empresa.com [qa|admin]\n");
}

$senha = getenv('SENHA_NOVA') ?: null; // para scripts; no uso normal, pergunta
if (!$senha) {
    echo 'Senha (mín. 10 caracteres): ';
    shell_exec('stty -echo 2>/dev/null');
    $senha = trim((string) fgets(STDIN));
    shell_exec('stty echo 2>/dev/null');
    echo "\n";
}
if (mb_strlen($senha) < 10) exit("A senha precisa ter pelo menos 10 caracteres.\n");

$email = mb_strtolower($email);
$hash = password_hash($senha, PASSWORD_DEFAULT);
if (Db::um('SELECT id FROM usuarios WHERE email = ?', [$email])) {
    Db::executar('UPDATE usuarios SET nome = ?, senha_hash = ?, papel = ?, ativo = 1 WHERE email = ?', [$nome, $hash, $papel, $email]);
    echo "Usuário atualizado: $email\n";
} else {
    Db::executar('INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES (?, ?, ?, ?)', [$nome, $email, $hash, $papel]);
    echo "Usuário criado: $email\n";
}
