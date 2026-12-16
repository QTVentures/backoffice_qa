// De onde o Testa Aí lê os dados:
// - 'github' (padrão no GitHub Pages): direto da API do GitHub, com o token de cada QA.
// - 'api': da API PHP de api/ (para quando estiver na HostGator).
// - 'supabase': igual ao GitHub Pages, mas o login é por e-mail e senha (Supabase) e o token do GitHub
//   fica numa Edge Function, não no navegador. Liga quando VITE_SUPABASE_URL e a chave existem.
export const SUPABASE = {
  url: ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '').replace(/\/$/, ''),
  chave: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '',
};
export const MODO: 'github' | 'api' | 'supabase' =
  import.meta.env.VITE_MODO === 'api' ? 'api' : SUPABASE.url && SUPABASE.chave ? 'supabase' : 'github';

export const GITHUB = {
  // Repositório dos testes: workflow, runs e branches vêm daqui.
  repoTestes: 'QTVentures/automation_qa',
  workflow: 'e2e.yml',
  // Repositório deste backoffice: o workflow de uptime grava o histórico no branch de dados.
  repoDados: 'QTVentures/backoffice_qa',
  branchDados: 'dados-uptime',
  arquivoUptime: 'uptime.json',
  // O workflow Casos grava a lista de casos de teste aqui.
  branchCasos: 'dados-casos',
  arquivoCasos: 'casos.json',
};

// Produtos e tags de produto (mesmos de api/config/catalogo.php e monitor/listar-casos.mjs).
export const PRODUTOS = [
  { id: 'brcpix', nome: 'BrcPix', tag: '@brcpix' },
  { id: 'globaldex', nome: 'GlobalDex', tag: '@globaldex' },
  { id: 'verticos', nome: 'Verticos', tag: '@verticos' },
];

export const BRANCHES_PREFERIDOS = ['develop', 'main'];
