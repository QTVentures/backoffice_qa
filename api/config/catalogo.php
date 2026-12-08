<?php
// O que a tela "Rodar testes" oferece. Segue as tags do README do automation_qa.
return [
    'produtos' => [
        ['id' => 'brcpix', 'nome' => 'BrcPix', 'tag' => '@brcpix'],
        ['id' => 'globaldex', 'nome' => 'GlobalDex', 'tag' => '@globaldex'],
    ],
    'tags' => [
        ['tag' => '@smoke', 'descricao' => 'caminhos felizes críticos'],
        ['tag' => '@regressivo', 'descricao' => 'regressivo completo'],
        ['tag' => '@stage', 'descricao' => 'fumaça com login real no stage'],
    ],
    'branches' => ['main', 'develop'],
];
