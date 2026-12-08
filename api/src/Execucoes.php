<?php
declare(strict_types=1);

namespace Backoffice;

/** Execuções do workflow E2E do automation_qa: listar, disparar e sincronizar resumo/relatório. */
final class Execucoes
{
    private const ARTIFACT_RELATORIO = 'relatorio-playwright';
    private const ARTIFACT_JSON = 'resultado-json';
    private const CACHE_SEGUNDOS = 10;

    public static function listar(): array
    {
        $runs = self::runsDoGitHub();
        if (!$runs) return [];

        $ids = array_column($runs, 'id');
        $marcas = implode(',', array_fill(0, count($ids), '?'));
        $resumos = [];
        foreach (Db::todos("SELECT * FROM execucoes WHERE run_id IN ($marcas)", $ids) as $r) $resumos[$r['run_id']] = $r;
        $disparos = [];
        foreach (Db::todos("SELECT d.run_id, d.filtro, u.nome FROM disparos d JOIN usuarios u ON u.id = d.usuario_id WHERE d.run_id IN ($marcas)", $ids) as $d) $disparos[$d['run_id']] = $d;

        return array_map(function (array $r) use ($resumos, $disparos): array {
            $resumo = $resumos[$r['id']] ?? null;
            $disparo = $disparos[$r['id']] ?? null;
            $inicio = $r['run_started_at'] ?? $r['created_at'];
            $fim = $r['status'] === 'completed' ? strtotime($r['updated_at']) : null;
            return [
                'id' => $r['id'],
                'numero' => $r['run_number'],
                'status' => self::status($r),
                'origem' => match ($r['event']) {
                    'workflow_dispatch' => 'manual',
                    'schedule' => 'agendado',
                    'pull_request' => 'pr',
                    default => 'push',
                },
                // Push, PR e agendado usam o padrão do workflow (@regressivo).
                'filtro' => $disparo['filtro'] ?? ($r['event'] === 'workflow_dispatch' ? null : '@regressivo'),
                'branch' => $r['head_branch'],
                'disparadoPor' => $disparo['nome'] ?? ($r['event'] === 'workflow_dispatch' ? null : $r['actor']['login'] ?? null),
                'inicio' => $inicio,
                'duracaoS' => $fim ? max(0, $fim - strtotime($inicio)) : null,
                'resumo' => $resumo && $resumo['passou'] !== null ? [
                    'passou' => (int) $resumo['passou'],
                    'falhou' => (int) $resumo['falhou'],
                    'instavel' => (int) $resumo['instavel'],
                    'pulado' => (int) $resumo['pulado'],
                ] : null,
                'urlGithub' => $r['html_url'],
                'relatorioDisponivel' => $r['status'] === 'completed' && strtotime($r['created_at']) > time() - 14 * 86400,
                'urlRelatorio' => "/api/execucoes/{$r['id']}/relatorio/",
            ];
        }, $runs);
    }

    private static function status(array $r): string
    {
        if ($r['status'] !== 'completed') return $r['status'] === 'in_progress' ? 'rodando' : 'na_fila';
        return match ($r['conclusion']) {
            'success' => 'passou',
            'failure', 'timed_out', 'startup_failure' => 'falhou',
            default => 'cancelado',
        };
    }

    /** Lista do GitHub com cache curto: várias telas abertas não estouram o limite da API. */
    private static function runsDoGitHub(): array
    {
        $cache = Config::caminho('PASTA_RELATORIOS', './dados/relatorios') . '/../cache-runs.json';
        if (is_file($cache) && filemtime($cache) > time() - self::CACHE_SEGUNDOS) {
            return json_decode((string) file_get_contents($cache), true) ?? [];
        }
        $dados = GitHub::get('/repos/' . GitHub::repo() . '/actions/workflows/' . GitHub::workflow() . '/runs?per_page=40');
        $runs = $dados['workflow_runs'] ?? [];
        self::vincularDisparos($runs);
        @mkdir(dirname($cache), 0770, true);
        file_put_contents($cache, json_encode($runs));
        return $runs;
    }

    /**
     * O GitHub não devolve o id do run no disparo. Liga cada disparo nosso ao primeiro run manual
     * criado logo depois dele, no mesmo branch, que ainda não tem dono.
     */
    private static function vincularDisparos(array $runs): void
    {
        $pendentes = Db::todos('SELECT * FROM disparos WHERE run_id IS NULL AND em >= ? ORDER BY em', [Db::agora(-3600)]);
        if (!$pendentes) return;
        $usados = array_column(Db::todos('SELECT run_id FROM disparos WHERE run_id IS NOT NULL AND em >= ?', [Db::agora(-7200)]), 'run_id');
        $manuais = array_reverse(array_filter($runs, fn ($r) => $r['event'] === 'workflow_dispatch'));
        foreach ($pendentes as $d) {
            $quando = strtotime($d['em'] . ' UTC');
            foreach ($manuais as $r) {
                $criado = strtotime($r['created_at']);
                if (in_array($r['id'], $usados) || $r['head_branch'] !== $d['branch']) continue;
                if ($criado >= $quando - 5 && $criado <= $quando + 120) {
                    Db::executar('UPDATE disparos SET run_id = ? WHERE id = ?', [$r['id'], $d['id']]);
                    $usados[] = $r['id'];
                    break;
                }
            }
        }
    }

    /**
     * Monta o filtro de tags a partir do catálogo. Só aceita valores do catálogo: o workflow
     * interpola o input direto no shell, então texto livre aqui seria injeção de comando no CI.
     */
    public static function disparar(array $usuario, array $pedido): void
    {
        $catalogo = Config::catalogo();
        $tags = array_column($catalogo['tags'], 'tag');
        $produtos = array_column($catalogo['produtos'], 'tag', 'id');

        $tag = (string) ($pedido['tag'] ?? '');
        $branch = (string) ($pedido['branch'] ?? '');
        $produto = $pedido['produto'] ?? null;
        if (!in_array($tag, $tags, true)) throw new ErroHttp(422, 'Suíte inválida.');
        if (!in_array($branch, $catalogo['branches'], true)) throw new ErroHttp(422, 'Branch inválido.');
        if ($produto !== null && !isset($produtos[$produto])) throw new ErroHttp(422, 'Produto inválido.');

        // Playwright usa o --grep como regex: os lookaheads exigem as duas tags, em qualquer ordem.
        $filtro = $produto === null ? $tag : "(?=.*{$produtos[$produto]})(?=.*$tag)";
        $rotulo = $produto === null ? $tag : "{$produtos[$produto]} $tag";

        GitHub::post('/repos/' . GitHub::repo() . '/actions/workflows/' . GitHub::workflow() . '/dispatches', [
            'ref' => $branch,
            'inputs' => ['grep' => $filtro],
        ]);
        Db::executar('INSERT INTO disparos (usuario_id, filtro, branch, em) VALUES (?, ?, ?, ?)', [$usuario['id'], $rotulo, $branch, Db::agora()]);
        @unlink(Config::caminho('PASTA_RELATORIOS', './dados/relatorios') . '/../cache-runs.json');
    }

    /** Chamado pelo cron: grava o resumo (passou/falhou) dos runs concluídos que ainda não têm. */
    public static function sincronizarResumos(): int
    {
        $feitos = 0;
        foreach (self::runsDoGitHub() as $r) {
            if ($r['status'] !== 'completed') continue;
            if (Db::um('SELECT run_id FROM execucoes WHERE run_id = ?', [$r['id']])) continue;
            $artifacts = self::artifacts((int) $r['id']);
            $resumo = isset($artifacts[self::ARTIFACT_JSON]) ? self::lerResumo((int) $r['id'], $artifacts[self::ARTIFACT_JSON]) : null;
            Db::executar(
                'INSERT INTO execucoes (run_id, passou, falhou, instavel, pulado, relatorio_artifact_id, sincronizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [$r['id'], $resumo['passou'] ?? null, $resumo['falhou'] ?? null, $resumo['instavel'] ?? null, $resumo['pulado'] ?? null, $artifacts[self::ARTIFACT_RELATORIO] ?? null, Db::agora()]
            );
            $feitos++;
        }
        return $feitos;
    }

    private static function artifacts(int $runId): array
    {
        $dados = GitHub::get('/repos/' . GitHub::repo() . "/actions/runs/$runId/artifacts");
        $porNome = [];
        foreach ($dados['artifacts'] ?? [] as $a) {
            if (!$a['expired']) $porNome[$a['name']] = (int) $a['id'];
        }
        return $porNome;
    }

    /** Soma os stats dos JSONs do Playwright (core.json e produtos.json). */
    private static function lerResumo(int $runId, int $artifactId): ?array
    {
        $zip = sys_get_temp_dir() . "/bqa-json-$runId.zip";
        GitHub::baixarArtifact($artifactId, $zip);
        $z = new \ZipArchive();
        if ($z->open($zip) !== true) return null;
        $total = ['passou' => 0, 'falhou' => 0, 'instavel' => 0, 'pulado' => 0];
        for ($i = 0; $i < $z->numFiles; $i++) {
            if (!str_ends_with($z->getNameIndex($i), '.json')) continue;
            $stats = json_decode((string) $z->getFromIndex($i), true)['stats'] ?? null;
            if (!$stats) continue;
            $total['passou'] += (int) ($stats['expected'] ?? 0);
            $total['falhou'] += (int) ($stats['unexpected'] ?? 0);
            $total['instavel'] += (int) ($stats['flaky'] ?? 0);
            $total['pulado'] += (int) ($stats['skipped'] ?? 0);
        }
        $z->close();
        unlink($zip);
        return $total;
    }

    /**
     * Serve um arquivo do relatório HTML do Playwright, baixando e extraindo o artifact na primeira vez.
     * Fica atrás do login: o relatório tem prints e vídeos das telas logadas dos produtos.
     */
    public static function servirRelatorio(int $runId, string $caminho): never
    {
        $base = Config::caminho('PASTA_RELATORIOS', './dados/relatorios') . "/$runId";
        if (!is_dir($base)) self::extrairRelatorio($runId, $base);

        if ($caminho === '' || $caminho === '/') {
            // O workflow gera um relatório para "core" e outro para "produtos".
            $alvo = is_file("$base/produtos/index.html") ? 'produtos/' : (is_file("$base/core/index.html") ? 'core/' : 'index.html');
            header('Location: ' . strtok($_SERVER['REQUEST_URI'], '?') . $alvo, true, 302);
            exit;
        }
        if (str_ends_with($caminho, '/')) $caminho .= 'index.html';

        $real = realpath("$base/$caminho");
        $raiz = realpath($base);
        if (!$real || !$raiz || !str_starts_with($real, $raiz . DIRECTORY_SEPARATOR) || !is_file($real)) {
            throw new ErroHttp(404, 'Arquivo do relatório não encontrado.');
        }
        $tipos = ['html' => 'text/html; charset=utf-8', 'js' => 'text/javascript', 'css' => 'text/css', 'json' => 'application/json', 'png' => 'image/png', 'jpeg' => 'image/jpeg', 'jpg' => 'image/jpeg', 'webm' => 'video/webm', 'zip' => 'application/zip', 'svg' => 'image/svg+xml', 'txt' => 'text/plain; charset=utf-8', 'ttf' => 'font/ttf', 'woff2' => 'font/woff2'];
        header('Content-Type: ' . ($tipos[strtolower(pathinfo($real, PATHINFO_EXTENSION))] ?? 'application/octet-stream'));
        header('Content-Length: ' . filesize($real));
        header('Cache-Control: private, max-age=86400');
        header('X-Content-Type-Options: nosniff');
        readfile($real);
        exit;
    }

    private static function extrairRelatorio(int $runId, string $destino): void
    {
        $artifactId = Db::um('SELECT relatorio_artifact_id FROM execucoes WHERE run_id = ?', [$runId])['relatorio_artifact_id'] ?? null;
        $artifactId ??= self::artifacts($runId)[self::ARTIFACT_RELATORIO] ?? null;
        if (!$artifactId) throw new ErroHttp(404, 'Esta execução não tem relatório (ou ele já expirou no GitHub).');

        $zip = sys_get_temp_dir() . "/bqa-relatorio-$runId.zip";
        GitHub::baixarArtifact((int) $artifactId, $zip);
        $z = new \ZipArchive();
        if ($z->open($zip) !== true) throw new ErroHttp(502, 'O relatório baixado está corrompido.');
        for ($i = 0; $i < $z->numFiles; $i++) {
            $nome = $z->getNameIndex($i);
            if (str_contains($nome, '..') || str_starts_with($nome, '/') || str_contains($nome, '\\')) {
                $z->close();
                unlink($zip);
                throw new ErroHttp(502, 'O relatório tem caminhos inválidos e foi recusado.');
            }
        }
        $temporario = "$destino.tmp-" . bin2hex(random_bytes(4));
        mkdir($temporario, 0770, true);
        $z->extractTo($temporario);
        $z->close();
        unlink($zip);
        rename($temporario, $destino);
    }
}
