<?php
declare(strict_types=1);

// Cron do cPanel (a cada 5 minutos):
//   */5 * * * * /usr/local/bin/php /home/<usuario>/backoffice_api/cron/a-cada-5-minutos.php >/dev/null 2>&1
if (PHP_SAPI !== 'cli') exit("Só pela linha de comando.\n");
require dirname(__DIR__) . '/src/bootstrap.php';

use Backoffice\{Checagem, Config, Execucoes};

// Trava simples para dois crons não rodarem ao mesmo tempo se um demorar.
$trava = fopen(sys_get_temp_dir() . '/backoffice-qa-cron.lock', 'c');
if (!flock($trava, LOCK_EX | LOCK_NB)) exit("Já há uma execução em andamento.\n");

try {
    echo implode("\n", Checagem::rodar()), "\n";
} catch (Throwable $e) {
    fwrite(STDERR, "Uptime: {$e->getMessage()}\n");
}

if (Config::texto('GITHUB_TOKEN') !== '') {
    try {
        echo 'Execuções sincronizadas: ', Execucoes::sincronizarResumos(), "\n";
        if (Execucoes::sincronizarCasos()) echo "Lista de casos atualizada.\n";
    } catch (Throwable $e) {
        fwrite(STDERR, "Execuções: {$e->getMessage()}\n");
    }
}
