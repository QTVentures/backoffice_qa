<?php
declare(strict_types=1);

namespace Backoffice;

/** Faz as checagens HTTP de todos os apps em paralelo, grava o resultado e abre/fecha incidentes. */
final class Checagem
{
    private const FALHAS_PARA_ABRIR = 2; // uma falha isolada não acorda ninguém
    private const TIMEOUT_SEGUNDOS = 15;
    private const RETENCAO_DIAS = 90;

    public static function rodar(): array
    {
        $apps = Db::todos('SELECT * FROM apps WHERE ativo = 1');
        $multi = curl_multi_init();
        $handles = [];
        foreach ($apps as $a) {
            $ch = curl_init($a['url']);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_MAXREDIRS => 5,
                CURLOPT_TIMEOUT => self::TIMEOUT_SEGUNDOS,
                CURLOPT_CONNECTTIMEOUT => 10,
                CURLOPT_USERAGENT => 'BackofficeQA-Uptime/1.0',
                CURLOPT_ENCODING => '',
            ]);
            curl_multi_add_handle($multi, $ch);
            $handles[(int) $a['id']] = $ch;
        }
        do {
            $status = curl_multi_exec($multi, $ativos);
            if ($ativos) curl_multi_select($multi, 1.0);
        } while ($ativos && $status === CURLM_OK);

        $resultado = [];
        foreach ($apps as $a) {
            $ch = $handles[(int) $a['id']];
            $http = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
            $ms = (int) round(curl_getinfo($ch, CURLINFO_TOTAL_TIME) * 1000);
            $erroCurl = curl_error($ch);
            $corpo = (string) curl_multi_getcontent($ch);
            curl_multi_remove_handle($multi, $ch);
            curl_close($ch);

            $erro = null;
            if ($erroCurl !== '') $erro = 'Sem resposta: ' . mb_substr($erroCurl, 0, 200);
            elseif ($http >= 400 || $http === 0) $erro = "HTTP $http";
            elseif ($a['texto_esperado'] && !str_contains($corpo, $a['texto_esperado'])) $erro = 'Página respondeu sem o texto esperado';

            Db::executar(
                'INSERT INTO checagens (app_id, em, ok, http_status, latencia_ms, erro) VALUES (?, ?, ?, ?, ?, ?)',
                [$a['id'], Db::agora(), $erro ? 0 : 1, $http ?: null, $erro && $erroCurl ? null : $ms, $erro]
            );
            self::atualizarIncidente($a, $erro);
            $resultado[] = sprintf('%-22s %s %s', $a['nome'], $erro ? 'FALHOU' : 'ok', $erro ?? "{$ms}ms");
        }
        curl_multi_close($multi);

        Db::executar('DELETE FROM checagens WHERE em < ?', [Db::agora(-self::RETENCAO_DIAS * 86400)]);
        return $resultado;
    }

    private static function atualizarIncidente(array $app, ?string $erro): void
    {
        $aberto = Db::um('SELECT * FROM incidentes WHERE app_id = ? AND fim IS NULL', [$app['id']]);
        if (!$erro) {
            if ($aberto) {
                Db::executar('UPDATE incidentes SET fim = ? WHERE id = ?', [Db::agora(), $aberto['id']]);
                $min = (int) round((time() - strtotime($aberto['inicio'] . ' UTC')) / 60);
                Alertas::enviar("{$app['nome']} voltou", "{$app['url']} respondeu de novo depois de ~{$min} min fora.");
            }
            return;
        }
        if ($aberto) return;

        $ultimas = Db::todos('SELECT ok FROM checagens WHERE app_id = ? ORDER BY em DESC LIMIT ' . self::FALHAS_PARA_ABRIR, [$app['id']]);
        if (count($ultimas) < self::FALHAS_PARA_ABRIR || array_sum(array_column($ultimas, 'ok')) > 0) return;

        Db::executar('INSERT INTO incidentes (app_id, inicio, motivo) VALUES (?, ?, ?)', [$app['id'], Db::agora(), $erro]);
        Alertas::enviar("{$app['nome']} fora do ar", "{$app['url']}: $erro");
    }
}
