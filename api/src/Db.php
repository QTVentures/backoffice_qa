<?php
declare(strict_types=1);

namespace Backoffice;

use PDO;

final class Db
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (!self::$pdo) {
            $dsn = Config::texto('DB_DSN', 'sqlite:./dados/backoffice.sqlite');
            if (str_starts_with($dsn, 'sqlite:')) {
                $arquivo = Config::resolver(substr($dsn, 7));
                if (!is_dir(dirname($arquivo))) mkdir(dirname($arquivo), 0770, true);
                $dsn = 'sqlite:' . $arquivo;
            }
            self::$pdo = new PDO($dsn, Config::texto('DB_USUARIO') ?: null, Config::texto('DB_SENHA') ?: null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        }
        return self::$pdo;
    }

    public static function sqlite(): bool
    {
        return self::pdo()->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite';
    }

    public static function todos(string $sql, array $params = []): array
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        return $st->fetchAll();
    }

    public static function um(string $sql, array $params = []): ?array
    {
        return self::todos($sql, $params)[0] ?? null;
    }

    public static function executar(string $sql, array $params = []): int
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        return (int) self::pdo()->lastInsertId();
    }

    public static function agora(int $deslocamentoSegundos = 0): string
    {
        return gmdate('Y-m-d H:i:s', time() + $deslocamentoSegundos);
    }

    /** '2026-12-08 04:22:00' (UTC no banco) → '2026-12-08T04:22:00Z' para o front. */
    public static function iso(?string $data): ?string
    {
        return $data ? str_replace(' ', 'T', substr($data, 0, 19)) . 'Z' : null;
    }
}
