<?php
declare(strict_types=1);

namespace Backoffice;

/** Avisa quando um app cai e quando volta. E-mail pelo mail() da hospedagem e/ou webhook de chat. */
final class Alertas
{
    public static function enviar(string $titulo, string $texto): void
    {
        foreach (Config::lista('ALERTA_EMAILS') as $email) {
            @mail($email, "[Backoffice QA] $titulo", $texto, "Content-Type: text/plain; charset=utf-8\r\n");
        }

        $url = Config::texto('ALERTA_WEBHOOK_URL');
        if ($url === '') return;
        $mensagem = "*$titulo*\n$texto";
        $corpo = match (Config::texto('ALERTA_WEBHOOK_TIPO', 'slack')) {
            'discord' => ['content' => $mensagem],
            default => ['text' => $mensagem], // Slack e Google Chat aceitam {"text": ...}
        };
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => json_encode($corpo),
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 10,
        ]);
        curl_exec($ch);
        curl_close($ch);
    }
}
