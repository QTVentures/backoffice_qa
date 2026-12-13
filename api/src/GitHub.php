<?php
declare(strict_types=1);

namespace Backoffice;

/** Cliente mínimo da API REST do GitHub. O token fica só no servidor. */
final class GitHub
{
    public static function repo(): string
    {
        return Config::texto('GITHUB_REPO', 'qtventures/automation_qa');
    }

    public static function workflow(): string
    {
        return Config::texto('GITHUB_WORKFLOW', 'e2e.yml');
    }

    public static function get(string $caminho): array
    {
        return self::chamar('GET', $caminho);
    }

    /** Conteúdo bruto de um arquivo (Contents API com Accept raw). */
    public static function raw(string $caminho): string
    {
        $ch = curl_init('https://api.github.com' . $caminho);
        curl_setopt_array($ch, [
            CURLOPT_HTTPHEADER => array_merge(self::cabecalhos(), ['Accept: application/vnd.github.raw+json']),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
        ]);
        $corpo = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        if ($corpo === false || $status >= 400) throw new ErroHttp(502, "GitHub respondeu $status ao ler $caminho.");
        return $corpo;
    }

    public static function post(string $caminho, array $corpo): array
    {
        return self::chamar('POST', $caminho, $corpo);
    }

    /** Baixa um artifact (zip) para o arquivo indicado. */
    public static function baixarArtifact(int $artifactId, string $destino): void
    {
        $fp = fopen($destino, 'wb');
        $ch = curl_init('https://api.github.com/repos/' . self::repo() . "/actions/artifacts/$artifactId/zip");
        curl_setopt_array($ch, [
            CURLOPT_HTTPHEADER => self::cabecalhos(),
            CURLOPT_FOLLOWLOCATION => true, // o GitHub redireciona para um link temporário de download
            CURLOPT_FILE => $fp,
            CURLOPT_TIMEOUT => 120,
            CURLOPT_FAILONERROR => true,
        ]);
        $ok = curl_exec($ch);
        $erro = curl_error($ch);
        curl_close($ch);
        fclose($fp);
        if (!$ok) {
            @unlink($destino);
            throw new ErroHttp(502, "Não foi possível baixar o relatório do GitHub ($erro).");
        }
    }

    private static function cabecalhos(): array
    {
        $token = Config::texto('GITHUB_TOKEN');
        if ($token === '') throw new ErroHttp(503, 'GITHUB_TOKEN não configurado no servidor.');
        return [
            'Accept: application/vnd.github+json',
            'Authorization: Bearer ' . $token,
            'X-GitHub-Api-Version: 2022-11-28',
            'User-Agent: backoffice-qa',
        ];
    }

    private static function chamar(string $metodo, string $caminho, ?array $corpo = null): array
    {
        $ch = curl_init('https://api.github.com' . $caminho);
        $opcoes = [
            CURLOPT_CUSTOMREQUEST => $metodo,
            CURLOPT_HTTPHEADER => self::cabecalhos(),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
        ];
        if ($corpo !== null) {
            $opcoes[CURLOPT_POSTFIELDS] = json_encode($corpo);
            $opcoes[CURLOPT_HTTPHEADER][] = 'Content-Type: application/json';
        }
        curl_setopt_array($ch, $opcoes);
        $resposta = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $erro = curl_error($ch);
        curl_close($ch);

        if ($resposta === false) throw new ErroHttp(502, "GitHub fora do alcance ($erro).");
        $dados = json_decode($resposta ?: '{}', true) ?? [];
        if ($status >= 400) {
            $msg = $dados['message'] ?? 'erro desconhecido';
            throw new ErroHttp(502, "GitHub respondeu $status: $msg");
        }
        return $dados;
    }
}
