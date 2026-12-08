<?php
declare(strict_types=1);

// Só para desenvolvimento: gera 30 dias de checagens SIMULADAS para ver as telas com dados.
// Recusa rodar fora do SQLite para não sujar o banco de produção.
if (PHP_SAPI !== 'cli') exit("Só pela linha de comando.\n");
require dirname(__DIR__) . '/src/bootstrap.php';

use Backoffice\Db;

if (!Db::sqlite()) exit("dados-demo só roda com SQLite (desenvolvimento).\n");

Db::pdo()->exec('DELETE FROM checagens; DELETE FROM incidentes;');
mt_srand(42);
$apps = Db::todos('SELECT * FROM apps');
$st = Db::pdo()->prepare('INSERT INTO checagens (app_id, em, ok, http_status, latencia_ms, erro) VALUES (?, ?, ?, ?, ?, ?)');
Db::pdo()->beginTransaction();
foreach ($apps as $i => $a) {
    $base = [380, 620, 450, 900][$i % 4];
    $queda = time() - (3 + $i * 6) * 86400; // uma queda simulada por app, em dias diferentes
    for ($t = time() - 30 * 86400; $t <= time(); $t += 300) {
        $caiu = $t >= $queda && $t < $queda + (2 + $i) * 900;
        $ms = (int) ($base + 120 * sin($t / 7200) + mt_rand(-60, 140));
        $st->execute([$a['id'], gmdate('Y-m-d H:i:s', $t), $caiu ? 0 : 1, $caiu ? 503 : 200, $caiu ? null : $ms, $caiu ? 'HTTP 503' : null]);
    }
    Db::executar('INSERT INTO incidentes (app_id, inicio, fim, motivo) VALUES (?, ?, ?, ?)', [$a['id'], gmdate('Y-m-d H:i:s', $queda), gmdate('Y-m-d H:i:s', $queda + (2 + $i) * 900), 'HTTP 503 (simulado)']);
}
Db::pdo()->commit();
echo 'Checagens simuladas para ', count($apps), " apps.\n";
