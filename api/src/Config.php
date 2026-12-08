<?php
declare(strict_types=1);

namespace Backoffice;

/** Lê o .env (formato CHAVE=valor) sem depender de biblioteca: a HostGator não tem Composer garantido. */
final class Config
{
    private static array $valores = [];

    public static function carregar(string $arquivo): void
    {
        if (is_file($arquivo)) {
            foreach (file($arquivo, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $linha) {
                $linha = trim($linha);
                if ($linha === '' || $linha[0] === '#' || !str_contains($linha, '=')) continue;
                [$chave, $valor] = array_map('trim', explode('=', $linha, 2));
                $valor = preg_replace('/\s+#.*$/', '', $valor);
                self::$valores[$chave] = trim($valor, "\"'");
            }
        }
    }

    public static function texto(string $chave, string $padrao = ''): string
    {
        $env = getenv($chave);
        if ($env !== false && $env !== '') return $env;
        return self::$valores[$chave] ?? $padrao;
    }

    /** Caminhos relativos no .env são relativos à pasta api/. */
    public static function caminho(string $chave, string $padrao): string
    {
        return self::resolver(self::texto($chave, $padrao));
    }

    public static function resolver(string $caminho): string
    {
        return str_starts_with($caminho, '/') ? $caminho : RAIZ_API . '/' . preg_replace('#^\./#', '', $caminho);
    }

    public static function lista(string $chave): array
    {
        return array_values(array_filter(array_map('trim', explode(',', self::texto($chave)))));
    }

    public static function catalogo(): array
    {
        return require RAIZ_API . '/config/catalogo.php';
    }
}
