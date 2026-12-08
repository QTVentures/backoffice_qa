<?php
declare(strict_types=1);

// Front controller da API. Na HostGator, esta pasta vira public_html/api e o resto de api/
// fica fora do public_html (veja docs/deploy-hostgator.md).
$raiz = getenv('BACKOFFICE_API_RAIZ') ?: dirname(__DIR__);
require $raiz . '/src/bootstrap.php';

use Backoffice\{Auth, Config, ErroHttp, Execucoes, Http, Uptime};

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

$metodo = $_SERVER['REQUEST_METHOD'];
$caminho = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';
$caminho = '/' . trim(preg_replace('#^.*?/api(?=/|$)#', '', $caminho), '/');
// O relatório precisa da barra final para os caminhos relativos do Playwright funcionarem.
$barraFinal = str_ends_with(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '', '/');

try {
    Auth::iniciarSessao();
    if ($metodo !== 'GET') Http::exigirOrigemPropria();

    if ($caminho === '/auth/entrar' && $metodo === 'POST') {
        $c = Http::corpo();
        Http::json(['usuario' => Auth::entrar((string) ($c['email'] ?? ''), (string) ($c['senha'] ?? ''))]);
    }
    if ($caminho === '/auth/sair' && $metodo === 'POST') {
        Auth::sair();
        http_response_code(204);
        exit;
    }
    if ($caminho === '/saude') Http::json(['ok' => true]);

    // Daqui para baixo, só logado.
    $usuario = Auth::exigir();

    if ($caminho === '/auth/eu') Http::json(['usuario' => $usuario]);
    if ($caminho === '/apps') Http::json(['apps' => Uptime::apps()]);
    if (preg_match('#^/apps/(\d+)/latencia$#', $caminho, $m)) Http::json(['pontos' => Uptime::latencia((int) $m[1], (int) ($_GET['horas'] ?? 24))]);
    if ($caminho === '/incidentes') Http::json(['incidentes' => Uptime::incidentes()]);
    if ($caminho === '/catalogo') Http::json(Config::catalogo());
    if ($caminho === '/execucoes' && $metodo === 'GET') Http::json(['execucoes' => Execucoes::listar()]);
    if ($caminho === '/execucoes' && $metodo === 'POST') {
        Execucoes::disparar($usuario, Http::corpo());
        Http::json(['ok' => true], 202);
    }
    if (preg_match('#^/execucoes/(\d+)/relatorio(/.*)?$#', $caminho, $m)) {
        $arquivo = ltrim($m[2] ?? '', '/');
        if ($arquivo === '' && !$barraFinal) {
            header('Location: ' . parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) . '/', true, 301);
            exit;
        }
        Execucoes::servirRelatorio((int) $m[1], $arquivo === '' ? '/' : $arquivo . ($barraFinal ? '/' : ''));
    }

    throw new ErroHttp(404, 'Rota não encontrada.');
} catch (ErroHttp $e) {
    Http::json(['erro' => $e->getMessage()], $e->status);
} catch (Throwable $e) {
    error_log('[backoffice-qa] ' . $e);
    Http::json(['erro' => 'Erro interno. Veja o log de erros do PHP.'], 500);
}
