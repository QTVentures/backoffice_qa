import { BRANCHES_PREFERIDOS, GITHUB, MODO, PRODUTOS } from '../config/ambiente';
import { ErroApi } from './erro';
import type { App, CatalogoCasos, Caso, Credenciais, DiaUptime, Execucao, Incidente, NovaExecucao, PontoLatencia, StatusApp, Usuario } from './tipos';

/*
 * Fonte de dados do GitHub Pages: o navegador fala direto com a API do GitHub usando o token
 * do próprio QA. Não há servidor nosso, então quem não tem acesso ao automation_qa não vê nada.
 */

const CHAVE_TOKEN = 'testaai.token';
const API = 'https://api.github.com';

function tokenGuardado(): string | null {
  return sessionStorage.getItem(CHAVE_TOKEN) ?? localStorage.getItem(CHAVE_TOKEN);
}

function esquecerToken() {
  sessionStorage.removeItem(CHAVE_TOKEN);
  localStorage.removeItem(CHAVE_TOKEN);
}

async function gh<T>(caminho: string, init: RequestInit = {}, token = tokenGuardado(), aceitar = 'application/vnd.github+json'): Promise<T> {
  // No modo Supabase só lemos arquivos públicos (dados-uptime e dados-casos), sem token.
  if (!token && MODO !== 'supabase') throw new ErroApi(401, 'Entre com seu token do GitHub.');
  let resposta: Response;
  try {
    resposta = await fetch(`${API}${caminho}`, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: aceitar,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new ErroApi(0, 'Não foi possível falar com o GitHub. Verifique sua conexão.');
  }
  if (resposta.status === 204) return undefined as T;
  const corpo = await resposta.json().catch(() => ({}));
  if (resposta.status === 401) {
    esquecerToken();
    throw new ErroApi(401, 'Token do GitHub inválido ou expirado. Entre de novo.');
  }
  if (!resposta.ok) {
    const msg = (corpo as { message?: string }).message ?? 'erro desconhecido';
    if (resposta.status === 403 || resposta.status === 404) {
      throw new ErroApi(resposta.status, `O GitHub recusou o acesso (${msg}). Confira se o token tem acesso ao repositório e as permissões do guia de login.`);
    }
    throw new ErroApi(resposta.status, `O GitHub respondeu ${resposta.status}: ${msg}`);
  }
  return corpo as T;
}

// ---------- Login ----------

interface UsuarioGithub { id: number; login: string; name: string | null }
interface RepoGithub { permissions?: { push?: boolean; admin?: boolean } }

async function validar(token: string): Promise<Usuario> {
  const u = await gh<UsuarioGithub>('/user', {}, token);
  const repo = await gh<RepoGithub>(`/repos/${GITHUB.repoTestes}`, {}, token);
  if (!repo.permissions?.push) {
    throw new ErroApi(403, `Sua conta do GitHub (${u.login}) não tem permissão de escrita no ${GITHUB.repoTestes}. Peça acesso ao administrador.`);
  }
  return { id: u.id, nome: u.name || u.login, email: u.login, papel: repo.permissions.admin ? 'admin' : 'qa' };
}

// ---------- Uptime (arquivo gravado pelo workflow monitor/uptime) ----------

export interface ArquivoUptime {
  atualizadoEm: string;
  apps: { id: string; nome: string; url: string; limiteLentoMs: number }[];
  checagens: Record<string, [number, number | null, 0 | 1][]>; // [epoch s, ms, ok], últimos 7 dias
  dias: Record<string, Record<string, [number, number]>>; // dia → [oks, total], 90 dias
  incidentes: { id: number; appId: string; inicio: string; fim: string | null; motivo: string }[];
}

let cacheUptime: { em: number; dados: ArquivoUptime } | null = null;

export async function lerUptime(): Promise<ArquivoUptime> {
  if (cacheUptime && Date.now() - cacheUptime.em < 20_000) return cacheUptime.dados;
  try {
    const dados = await gh<ArquivoUptime>(
      `/repos/${GITHUB.repoDados}/contents/${GITHUB.arquivoUptime}?ref=${GITHUB.branchDados}`,
      {},
      undefined,
      'application/vnd.github.raw+json',
    );
    cacheUptime = { em: Date.now(), dados };
    return dados;
  } catch (e) {
    if (e instanceof ErroApi && e.status === 404) {
      return { atualizadoEm: '', apps: [], checagens: {}, dias: {}, incidentes: [] };
    }
    throw e;
  }
}

// O agendamento do GitHub Actions atrasa às vezes; acima de 45 min sem checagem, não afirmamos nada.
const DADO_VELHO_S = 45 * 60;

// O id numérico das telas é a posição do app no arquivo (1, 2, 3...).
export const idNumerico = (arquivo: ArquivoUptime, appId: string) => arquivo.apps.findIndex((a) => a.id === appId) + 1;

function diaUtc(epochMs: number) {
  return new Date(epochMs).toISOString().slice(0, 10);
}

export function montarApps(arquivo: ArquivoUptime): App[] {
  const agora = Date.now() / 1000;
  return arquivo.apps.map((a, i) => {
    const lista = arquivo.checagens[a.id] ?? [];
    const ultima = lista[lista.length - 1];
    let status: StatusApp = 'sem_dados';
    if (ultima && agora - ultima[0] < DADO_VELHO_S) {
      status = !ultima[2] ? 'fora' : (ultima[1] ?? 0) > a.limiteLentoMs ? 'lento' : 'no_ar';
    }
    const ult24 = lista.filter((c) => c[0] >= agora - 86400);
    const porDia = arquivo.dias[a.id] ?? {};
    const dias: DiaUptime[] = [];
    let oks30 = 0;
    let total30 = 0;
    for (let d = 29; d >= 0; d--) {
      const dia = diaUtc(Date.now() - d * 86400_000);
      const v = porDia[dia];
      if (v) {
        oks30 += v[0];
        total30 += v[1];
      }
      dias.push({ dia, uptime: v && v[1] ? (v[0] / v[1]) * 100 : null });
    }
    return {
      id: i + 1,
      nome: a.nome,
      url: a.url,
      status,
      latenciaMs: ultima ? ultima[1] : null,
      uptime24h: ult24.length ? (ult24.filter((c) => c[2]).length / ult24.length) * 100 : null,
      uptime30d: total30 ? (oks30 / total30) * 100 : null,
      ultimaChecagem: ultima ? new Date(ultima[0] * 1000).toISOString() : null,
      dias,
    };
  });
}

export function montarLatencia(arquivo: ArquivoUptime, appNum: number, horas: number): PontoLatencia[] {
  const app = arquivo.apps[appNum - 1];
  if (!app) return [];
  const desde = Date.now() / 1000 - horas * 3600;
  const linhas = (arquivo.checagens[app.id] ?? []).filter((c) => c[0] >= desde);
  const passo = Math.max(1, Math.ceil(linhas.length / 300));
  const pontos: PontoLatencia[] = [];
  for (let i = 0; i < linhas.length; i += passo) {
    const grupo = linhas.slice(i, i + passo);
    const oks = grupo.filter((c) => c[2] && c[1] != null);
    pontos.push({
      em: new Date(grupo[0][0] * 1000).toISOString(),
      ms: oks.length ? Math.round(oks.reduce((s, c) => s + (c[1] as number), 0) / oks.length) : null,
      ok: oks.length === grupo.length,
    });
  }
  return pontos;
}

// ---------- Execuções (GitHub Actions do automation_qa) ----------

export interface RunGithub {
  id: number;
  run_number: number;
  status: string;
  conclusion: string | null;
  event: string;
  head_branch: string;
  display_title: string;
  actor?: { login: string };
  triggering_actor?: { login: string };
  created_at: string;
  run_started_at?: string;
  updated_at: string;
  html_url: string;
}

/**
 * O e2e.yml dá nome ao run manual com o filtro ("E2E · <grep>"). Mostramos o que dá para ler:
 * as tags (@brcpix @smoke) ou, num caso só, o título dele sem as barras do regex.
 */
function filtroDoTitulo(run: RunGithub): string | null {
  if (run.event !== 'workflow_dispatch') return '@regressivo';
  const grep = run.display_title.replace(/^E2E · /, '');
  if (!grep || grep === run.display_title) return null;
  if (grep.startsWith('(?=')) return [...new Set(grep.match(/@[\w-]+/g) ?? [])].join(' ') || null;
  if (/^@[\w-]+$/.test(grep)) return grep;
  return grep.replace(/\\(.)/g, '$1');
}

export function montarExecucao(r: RunGithub): Execucao {
  const inicio = r.run_started_at ?? r.created_at;
  const concluido = r.status === 'completed';
  return {
    id: r.id,
    numero: r.run_number,
    status: !concluido
      ? r.status === 'in_progress' ? 'rodando' : 'na_fila'
      : r.conclusion === 'success' ? 'passou'
      : ['failure', 'timed_out', 'startup_failure'].includes(r.conclusion ?? '') ? 'falhou'
      : 'cancelado',
    origem: r.event === 'workflow_dispatch' ? 'manual' : r.event === 'schedule' ? 'agendado' : r.event === 'pull_request' ? 'pr' : 'push',
    filtro: filtroDoTitulo(r),
    branch: r.head_branch,
    disparadoPor: r.triggering_actor?.login ?? r.actor?.login ?? null,
    inicio,
    duracaoS: concluido ? Math.max(0, Math.round((new Date(r.updated_at).getTime() - new Date(inicio).getTime()) / 1000)) : null,
    // O resumo vem do artifact JSON, que o navegador não consegue baixar do GitHub (CORS).
    resumo: null,
    urlGithub: r.html_url,
    relatorioDisponivel: concluido && Date.now() - new Date(r.created_at).getTime() < 14 * 86400_000,
    urlRelatorio: `${r.html_url}#artifacts`,
  };
}

const escapar = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Playwright usa o --grep como regex. Um caso: o título completo, escapado. Produto inteiro: a tag
 * do produto e as tags escolhidas (lookaheads exigem todas, em qualquer ordem).
 * O workflow passa o valor por variável de ambiente, então nada aqui vira comando de shell.
 */
function montarFiltro(nova: NovaExecucao): string {
  if (nova.caso) return escapar(nova.caso);
  const produto = PRODUTOS.find((p) => p.id === nova.produto);
  if (!produto) throw new ErroApi(422, 'Produto inválido.');
  if (!nova.tags.length) return produto.tag;
  if (!nova.tags.every((t) => /^[\w-]+$/.test(t))) throw new ErroApi(422, 'Tag inválida.');
  return [produto.tag, ...nova.tags.map((t) => `@${t}`)].map((t) => `(?=.*${t})`).join('');
}

/** Lista de casos (arquivo público do workflow Casos) + branches do automation_qa. */
export async function montarCatalogo(branchesDoRepo: Promise<string[]>): Promise<CatalogoCasos> {
  const [nomes, lista] = await Promise.all([
    branchesDoRepo,
    gh<{ geradoEm: string; produtos: CatalogoCasos['produtos']; casos: Caso[] }>(
      `/repos/${GITHUB.repoDados}/contents/${GITHUB.arquivoCasos}?ref=${GITHUB.branchCasos}`,
      {},
      undefined,
      'application/vnd.github.raw+json',
    ).catch((e) => {
      // Antes do primeiro run do workflow Casos o arquivo não existe.
      if (e instanceof ErroApi && e.status === 404) return null;
      throw e;
    }),
  ]);
  const preferidos = BRANCHES_PREFERIDOS.filter((b) => nomes.includes(b));
  return {
    geradoEm: lista?.geradoEm ?? null,
    produtos: lista?.produtos ?? PRODUTOS,
    casos: lista?.casos ?? [],
    branches: [...preferidos, ...nomes.filter((n) => !preferidos.includes(n)).sort()],
  };
}

// ---------- Fonte ----------

export const apiGithub = {
  eu: async () => {
    const token = tokenGuardado();
    if (!token) throw new ErroApi(401, 'Entre com seu token do GitHub.');
    return { usuario: await validar(token) };
  },
  entrar: async (c: Credenciais) => {
    if (!('token' in c)) throw new ErroApi(400, 'Entre com seu token do GitHub.');
    const token = c.token.trim();
    const usuario = await validar(token);
    esquecerToken();
    (c.lembrar ? localStorage : sessionStorage).setItem(CHAVE_TOKEN, token);
    return { usuario };
  },
  sair: async () => esquecerToken(),

  apps: async () => ({ apps: montarApps(await lerUptime()) }),
  latencia: async (appId: number, horas = 24) => ({ pontos: montarLatencia(await lerUptime(), appId, horas) }),
  incidentes: async (): Promise<{ incidentes: Incidente[] }> => {
    const arquivo = await lerUptime();
    const desde = Date.now() - 30 * 86400_000;
    return {
      incidentes: arquivo.incidentes
        .filter((i) => !i.fim || new Date(i.inicio).getTime() >= desde)
        .sort((a, b) => b.inicio.localeCompare(a.inicio))
        .map((i) => ({ ...i, appId: idNumerico(arquivo, i.appId), appNome: arquivo.apps.find((a) => a.id === i.appId)?.nome ?? i.appId })),
    };
  },

  casos: () => montarCatalogo(gh<{ name: string }[]>(`/repos/${GITHUB.repoTestes}/branches?per_page=100`).then((b) => b.map((x) => x.name))),
  execucoes: async () => {
    const dados = await gh<{ workflow_runs: RunGithub[] }>(`/repos/${GITHUB.repoTestes}/actions/workflows/${GITHUB.workflow}/runs?per_page=40`);
    return { execucoes: dados.workflow_runs.map(montarExecucao) };
  },
  disparar: async (nova: NovaExecucao) => {
    await gh<void>(`/repos/${GITHUB.repoTestes}/actions/workflows/${GITHUB.workflow}/dispatches`, {
      method: 'POST',
      body: JSON.stringify({ ref: nova.branch, inputs: { grep: montarFiltro(nova) } }),
    });
    return { ok: true as const };
  },
};
