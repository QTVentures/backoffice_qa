// De onde o Testa Aí lê os dados:
// - 'github' (padrão no GitHub Pages): direto da API do GitHub, com o token de cada QA.
// - 'api': da API PHP de api/ (para quando estiver na HostGator).
export const MODO: 'github' | 'api' = import.meta.env.VITE_MODO === 'api' ? 'api' : 'github';

export const GITHUB = {
  // Repositório dos testes: workflow, runs e branches vêm daqui.
  repoTestes: 'QTVentures/automation_qa',
  workflow: 'e2e.yml',
  // Repositório deste backoffice: o workflow de uptime grava o histórico no branch de dados.
  repoDados: 'QTVentures/backoffice_qa',
  branchDados: 'dados-uptime',
  arquivoUptime: 'uptime.json',
};

// Mesmo catálogo de api/config/catalogo.php. Só estes valores viram filtro de execução.
export const CATALOGO = {
  produtos: [
    { id: 'brcpix', nome: 'BrcPix', tag: '@brcpix' },
    { id: 'globaldex', nome: 'GlobalDex', tag: '@globaldex' },
  ],
  tags: [
    { tag: '@smoke', descricao: 'caminhos felizes críticos' },
    { tag: '@regressivo', descricao: 'regressivo completo' },
    { tag: '@stage', descricao: 'fumaça com login real no stage' },
  ],
  branchesPreferidos: ['develop', 'main'],
};
