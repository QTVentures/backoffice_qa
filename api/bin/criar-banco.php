<?php
declare(strict_types=1);

// Cria as tabelas no banco do .env e cadastra os apps de sql/apps.sql.
// Em produção (MySQL) também dá para colar os .sql direto no phpMyAdmin.
if (PHP_SAPI !== 'cli') exit("Só pela linha de comando.\n");
require dirname(__DIR__) . '/src/bootstrap.php';

use Backoffice\Db;

$schema = Db::sqlite() ? 'schema.sqlite.sql' : 'schema.mysql.sql';
foreach ([$schema, 'apps.sql'] as $arquivo) {
    $sql = preg_replace('/^\s*--.*$/m', '', (string) file_get_contents(dirname(__DIR__) . "/sql/$arquivo"));
    foreach (array_filter(array_map('trim', explode(';', $sql))) as $comando) Db::pdo()->exec($comando);
    echo "ok: $arquivo\n";
}
