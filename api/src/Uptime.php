<?php
declare(strict_types=1);

namespace Backoffice;

/** Leitura do histórico de checagens para as telas. A escrita fica no cron/verificar-uptime.php. */
final class Uptime
{
    public static function apps(): array
    {
        $apps = Db::todos('SELECT * FROM apps WHERE ativo = 1 ORDER BY ordem, nome');
        $desde30 = gmdate('Y-m-d', time() - 29 * 86400) . ' 00:00:00';
        $desde24 = Db::agora(-86400);
        $dia = Db::sqlite() ? 'substr(em, 1, 10)' : 'DATE(em)';

        $porDia = [];
        foreach (Db::todos("SELECT app_id, $dia AS dia, AVG(ok) * 100 AS uptime FROM checagens WHERE em >= ? GROUP BY app_id, $dia", [$desde30]) as $l) {
            $porDia[$l['app_id']][$l['dia']] = round((float) $l['uptime'], 3);
        }
        $janela = [];
        foreach (Db::todos('SELECT app_id, AVG(CASE WHEN em >= ? THEN ok END) * 100 AS u24, AVG(ok) * 100 AS u30 FROM checagens WHERE em >= ? GROUP BY app_id', [$desde24, $desde30]) as $l) {
            $janela[$l['app_id']] = $l;
        }

        return array_map(function (array $a) use ($porDia, $janela): array {
            $id = (int) $a['id'];
            $ultima = Db::um('SELECT * FROM checagens WHERE app_id = ? ORDER BY em DESC LIMIT 1', [$id]);
            $dias = [];
            for ($i = 29; $i >= 0; $i--) {
                $d = gmdate('Y-m-d', time() - $i * 86400);
                $dias[] = ['dia' => $d, 'uptime' => $porDia[$id][$d] ?? null];
            }
            return [
                'id' => $id,
                'nome' => $a['nome'],
                'url' => $a['url'],
                'status' => self::status($ultima, (int) $a['limite_lento_ms']),
                'latenciaMs' => $ultima && $ultima['latencia_ms'] !== null ? (int) $ultima['latencia_ms'] : null,
                'uptime24h' => isset($janela[$id]['u24']) ? round((float) $janela[$id]['u24'], 3) : null,
                'uptime30d' => isset($janela[$id]['u30']) ? round((float) $janela[$id]['u30'], 3) : null,
                'ultimaChecagem' => Db::iso($ultima['em'] ?? null),
                'dias' => $dias,
            ];
        }, $apps);
    }

    private static function status(?array $ultima, int $limiteLento): string
    {
        // Checagem com mais de 20 min é dado velho: o cron parou, não dá para afirmar que o app está no ar.
        if (!$ultima || strtotime($ultima['em'] . ' UTC') < time() - 1200) return 'sem_dados';
        if (!$ultima['ok']) return 'fora';
        return (int) $ultima['latencia_ms'] > $limiteLento ? 'lento' : 'no_ar';
    }

    public static function latencia(int $appId, int $horas): array
    {
        $horas = max(1, min($horas, 24 * 30));
        $linhas = Db::todos('SELECT em, ok, latencia_ms FROM checagens WHERE app_id = ? AND em >= ? ORDER BY em', [$appId, Db::agora(-$horas * 3600)]);
        // Acima de ~300 pontos o gráfico não ganha nada; agrupa por faixa de tempo.
        $passo = max(1, (int) ceil(count($linhas) / 300));
        $pontos = [];
        foreach (array_chunk($linhas, $passo) as $grupo) {
            $oks = array_filter($grupo, fn ($l) => (int) $l['ok'] === 1);
            $pontos[] = [
                'em' => Db::iso($grupo[0]['em']),
                'ms' => $oks ? (int) round(array_sum(array_column($oks, 'latencia_ms')) / count($oks)) : null,
                'ok' => count($oks) === count($grupo),
            ];
        }
        return $pontos;
    }

    public static function incidentes(): array
    {
        $linhas = Db::todos(
            'SELECT i.*, a.nome AS app_nome FROM incidentes i JOIN apps a ON a.id = i.app_id WHERE i.fim IS NULL OR i.inicio >= ? ORDER BY i.inicio DESC LIMIT 50',
            [Db::agora(-30 * 86400)]
        );
        return array_map(fn ($i) => [
            'id' => (int) $i['id'],
            'appId' => (int) $i['app_id'],
            'appNome' => $i['app_nome'],
            'inicio' => Db::iso($i['inicio']),
            'fim' => Db::iso($i['fim']),
            'motivo' => $i['motivo'],
        ], $linhas);
    }
}
