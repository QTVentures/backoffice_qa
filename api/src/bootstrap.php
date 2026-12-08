<?php
declare(strict_types=1);

// Tudo em UTC no banco; o front converte para o fuso de quem está olhando.
date_default_timezone_set('UTC');

define('RAIZ_API', dirname(__DIR__));

spl_autoload_register(function (string $classe): void {
    $prefixo = 'Backoffice\\';
    if (str_starts_with($classe, $prefixo)) {
        $arquivo = __DIR__ . '/' . str_replace('\\', '/', substr($classe, strlen($prefixo))) . '.php';
        if (is_file($arquivo)) require $arquivo;
    }
});

Backoffice\Config::carregar(RAIZ_API . '/.env');
