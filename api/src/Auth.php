<?php
declare(strict_types=1);

namespace Backoffice;

/**
 * Login único do Squad QA: uma conta por pessoa (e-mail + senha), todas no mesmo backoffice.
 * Conta própria permite saber quem disparou cada execução e desligar alguém sem trocar a senha de todos.
 */
final class Auth
{
    private const MAX_TENTATIVAS = 5;
    private const JANELA_SEGUNDOS = 900;
    private const SESSAO_OCIOSA_SEGUNDOS = 8 * 3600;

    public static function iniciarSessao(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) return;
        session_name('bqa_sessao');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => Config::texto('COOKIE_SEGURO', '1') === '1',
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
        ini_set('session.use_strict_mode', '1');
        session_start();

        if (isset($_SESSION['ultimo_uso']) && time() - $_SESSION['ultimo_uso'] > self::SESSAO_OCIOSA_SEGUNDOS) {
            self::sair();
            session_start();
        }
        $_SESSION['ultimo_uso'] = time();
    }

    public static function entrar(string $email, string $senha): array
    {
        $email = mb_strtolower(trim($email));
        $chave = $email . '|' . Http::ip();
        $desde = Db::agora(-self::JANELA_SEGUNDOS);
        $tentativas = Db::um('SELECT COUNT(*) AS n FROM tentativas_login WHERE chave = ? AND em > ?', [$chave, $desde])['n'] ?? 0;
        if ($tentativas >= self::MAX_TENTATIVAS) {
            throw new ErroHttp(429, 'Muitas tentativas. Espere 15 minutos e tente de novo.');
        }

        $usuario = Db::um('SELECT * FROM usuarios WHERE email = ? AND ativo = 1', [$email]);
        // Mesmo sem usuário, roda o verify para o tempo de resposta não revelar quais e-mails existem.
        $hash = $usuario['senha_hash'] ?? password_hash(random_bytes(16), PASSWORD_DEFAULT);
        if (!password_verify($senha, $hash) || !$usuario) {
            Db::executar('INSERT INTO tentativas_login (chave, em) VALUES (?, ?)', [$chave, Db::agora()]);
            throw new ErroHttp(401, 'E-mail ou senha incorretos.');
        }

        if (password_needs_rehash($usuario['senha_hash'], PASSWORD_DEFAULT)) {
            Db::executar('UPDATE usuarios SET senha_hash = ? WHERE id = ?', [password_hash($senha, PASSWORD_DEFAULT), $usuario['id']]);
        }
        Db::executar('DELETE FROM tentativas_login WHERE chave = ?', [$chave]);
        Db::executar('UPDATE usuarios SET ultimo_acesso = ? WHERE id = ?', [Db::agora(), $usuario['id']]);

        session_regenerate_id(true);
        $_SESSION['usuario_id'] = (int) $usuario['id'];
        return self::publico($usuario);
    }

    public static function sair(): void
    {
        $_SESSION = [];
        if (session_status() === PHP_SESSION_ACTIVE) session_destroy();
    }

    public static function usuario(): ?array
    {
        $id = $_SESSION['usuario_id'] ?? null;
        if (!$id) return null;
        $u = Db::um('SELECT * FROM usuarios WHERE id = ? AND ativo = 1', [$id]);
        return $u ? self::publico($u) : null;
    }

    public static function exigir(): array
    {
        return self::usuario() ?? throw new ErroHttp(401, 'Sua sessão expirou. Entre de novo.');
    }

    private static function publico(array $u): array
    {
        return ['id' => (int) $u['id'], 'nome' => $u['nome'], 'email' => $u['email'], 'papel' => $u['papel']];
    }
}
