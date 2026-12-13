// Nomes que o QA entende para as tags do Playwright. Tag nova que não estiver aqui aparece
// com o nome da própria tag em maiúscula inicial, e só se aparecer em 2 casos ou mais do
// produto (isso descarta "@fulano" e outras @ que vêm de títulos de teste).

export interface RotuloTag {
  nome: string;
  ajuda: string;
}

/** Tipo de teste: quanto do produto o conjunto cobre. */
export const TIPOS: Record<string, RotuloTag> = {
  smoke: { nome: 'Caminhos críticos', ajuda: 'Poucos casos rápidos que mostram se o essencial do produto está de pé (smoke).' },
  regressivo: { nome: 'Regressivo completo', ajuda: 'Todos os casos que protegem o que já funcionava.' },
  stage: { nome: 'Login real (stage)', ajuda: 'Casos que entram com usuário real no ambiente de stage.' },
  producao: { nome: 'Produção (só leitura)', ajuda: 'Casos que rodam em produção sem alterar dados.' },
};

/** Módulo: a área do produto que o caso exercita. */
export const MODULOS: Record<string, RotuloTag> = {
  login: { nome: 'Login e acesso', ajuda: 'Entrada, sessão e redirecionamentos.' },
  seguranca: { nome: 'Segurança', ajuda: 'Permissões, rotas protegidas e proteção de dados.' },
  pix: { nome: 'Pix', ajuda: 'Cobranças e pagamentos via Pix.' },
  boleto: { nome: 'Boleto', ajuda: 'Emissão e pagamento de boletos.' },
  swap: { nome: 'Conversão (swap)', ajuda: 'Troca entre moedas.' },
  transferencias: { nome: 'Transferências', ajuda: 'Envio de valores.' },
  catalogo: { nome: 'Catálogo de produtos', ajuda: 'Cadastro e listagem de produtos.' },
  checkout: { nome: 'Checkout', ajuda: 'Fluxo de pagamento do cliente.' },
  clientes: { nome: 'Clientes', ajuda: 'Cadastro e consulta de clientes.' },
  cobrancas: { nome: 'Cobranças', ajuda: 'Criação e acompanhamento de cobranças.' },
  indicacoes: { nome: 'Indicações e comissões', ajuda: 'Programa de indicação.' },
  contas: { nome: 'Contas', ajuda: 'Contas e saldos.' },
  docs: { nome: 'Documentação', ajuda: 'Páginas de documentação da API.' },
  historico: { nome: 'Histórico e extrato', ajuda: 'Listagens de movimentações.' },
  integracoes: { nome: 'Integrações', ajuda: 'Chaves de API e webhooks.' },
  painel: { nome: 'Painel inicial', ajuda: 'Tela de resumo após o login.' },
  perfil: { nome: 'Perfil e conta', ajuda: 'Dados do usuário e preferências.' },
  telegram: { nome: 'Telegram', ajuda: 'Notificações pelo Telegram.' },
  conciliacao: { nome: 'Conciliação', ajuda: 'Conferência entre entradas e saídas.' },
  dashboard: { nome: 'Dashboard', ajuda: 'Indicadores e gráficos.' },
  saidas: { nome: 'Saídas', ajuda: 'Pagamentos e saídas financeiras.' },
  entradas: { nome: 'Entradas', ajuda: 'Recebimentos e entradas financeiras.' },
  plataforma: { nome: 'Plataforma', ajuda: 'Comportamento geral do sistema.' },
};

const capitalizar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).replace(/[-_]/g, ' ');

export const nomeTag = (tag: string) => (TIPOS[tag] ?? MODULOS[tag])?.nome ?? capitalizar(tag);
export const ajudaTag = (tag: string) => (TIPOS[tag] ?? MODULOS[tag])?.ajuda;
