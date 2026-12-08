<?php
declare(strict_types=1);

namespace Backoffice;

final class Http
{
    public static function json(mixed $dados, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function corpo(): array
    {
        $dados = json_decode(file_get_contents('php://input') ?: '{}', true);
        return is_array($dados) ? $dados : [];
    }

    /**
     * Toda escrita exige o cabeçalho que só o nosso front manda. Junto com o cookie SameSite=Strict,
     * isso impede que outro site faça um QA logado disparar execução sem querer (CSRF).
     */
    public static function exigirOrigemPropria(): void
    {
        if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'backoffice-qa') {
            throw new ErroHttp(403, 'Requisição recusada.');
        }
    }

    public static function ip(): string
    {
        return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    }
}
