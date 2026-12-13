// Contrato entre o front e a API PHP (api/public/index.php). Mudou aqui, muda lá.

export interface Usuario {
  id: number;
  nome: string;
  email: string; // no modo GitHub, é o login do GitHub
  papel: 'qa' | 'admin';
}

export type Credenciais = { email: string; senha: string } | { token: string; lembrar: boolean };

export type StatusApp = 'no_ar' | 'lento' | 'fora' | 'sem_dados';

export interface DiaUptime {
  dia: string; // AAAA-MM-DD
  uptime: number | null; // 0 a 100; null = sem checagem no dia
}

export interface App {
  id: number;
  nome: string;
  url: string;
  status: StatusApp;
  latenciaMs: number | null;
  uptime24h: number | null;
  uptime30d: number | null;
  ultimaChecagem: string | null; // ISO
  dias: DiaUptime[]; // últimos 30 dias, do mais antigo ao mais novo
}

export interface PontoLatencia {
  em: string; // ISO
  ms: number | null;
  ok: boolean;
}

export interface Incidente {
  id: number;
  appId: number;
  appNome: string;
  inicio: string;
  fim: string | null;
  motivo: string;
}

export type StatusExecucao = 'na_fila' | 'rodando' | 'passou' | 'falhou' | 'cancelado';

export interface ResumoTestes {
  passou: number;
  falhou: number;
  instavel: number;
  pulado: number;
}

export interface Execucao {
  id: number; // run id do GitHub Actions
  numero: number;
  status: StatusExecucao;
  origem: 'manual' | 'agendado' | 'push' | 'pr';
  filtro: string | null;
  branch: string;
  disparadoPor: string | null;
  inicio: string;
  duracaoS: number | null;
  resumo: ResumoTestes | null;
  urlGithub: string;
  relatorioDisponivel: boolean;
  urlRelatorio: string; // API PHP: relatório servido atrás do login; GitHub: página do run com os artifacts
}

export interface Caso {
  produto: string;
  projeto: string; // projeto do Playwright (globaldex, globaldex-stage...)
  id: string | null; // ID do caso no plano de teste, ex.: CT-S07 ou BOL-007
  titulo: string;
  tituloCompleto: string; // é o que o Playwright casa no --grep
  grupo: string; // describe do arquivo, ex.: "Boleto por digitação"
  tags: string[];
  arquivo: string;
}

export interface CatalogoCasos {
  geradoEm: string | null; // null = lista ainda não gerada
  produtos: { id: string; nome: string; tag: string }[];
  casos: Caso[];
  branches: string[];
}

export interface NovaExecucao {
  produto: string;
  tags: string[]; // tags sem @ (smoke, pix...): o caso precisa ter todas. Vazio = o produto inteiro
  caso: string | null; // tituloCompleto de um caso: roda só ele
  branch: string;
}
