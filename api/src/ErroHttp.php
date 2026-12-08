<?php
declare(strict_types=1);

namespace Backoffice;

/** Erro com status HTTP e mensagem que pode ir para a tela. */
final class ErroHttp extends \RuntimeException
{
    public function __construct(public readonly int $status, string $mensagem)
    {
        parent::__construct($mensagem);
    }
}
