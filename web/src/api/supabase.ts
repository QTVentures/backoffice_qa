import { SUPABASE } from '../config/ambiente';
import { ErroApi } from './erro';
import { idNumerico, lerUptime, montarApps, montarCatalogo, montarExecucao, montarLatencia, type RunGithub } from './github';
import type { CatalogoCasos, Credenciais, Incidente, NovaExecucao, Usuario } from './tipos';

/*
 * Fonte de dados do modo Supabase: login por e-mail e senha (Supabase Auth) e uma Edge Function
 * ("github") que guarda o token do GitHub. O navegador nunca vê o token. O uptime e a lista de casos
 * são arquivos públicos do repositório e são lidos direto, como no modo GitHub.
 */

const CHAVE_SESSAO = 'testaai.sessao';

interface Sessao { acesso: string; renovar: string; expiraEm: number }

const lerSessao = (): Sessao | null => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_SESSAO) ?? 'null') as Sessao | null;
  } catch {
    return null;
  }
};
const guardarSessao = (s: Sessao | null) => (s ? localStorage.setItem(CHAVE_SESSAO, JSON.stringify(s)) : localStorage.removeItem(CHAVE_SESSAO));

async function pedir<T>(caminho: string, init: RequestInit = {}, acesso?: string): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`${SUPABASE.url}${caminho}`, {
      ...init,
      headers: {
        apikey: SUPABASE.chave,
        Authorization: `Bearer ${acesso ?? SUPABASE.chave}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ErroApi(0, 'Não foi possível falar com o servidor. Verifique sua conexão.');
  }
  if (resposta.status === 204) return undefined as T;
  const corpo = (await resposta.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resposta.ok) {
    const msg = String(corpo.msg ?? corpo.error_description ?? corpo.erro ?? corpo.message ?? 'Erro desconhecido.');
    throw new ErroApi(resposta.status, traduzir(msg));
  }
  return corpo as T;
}

function traduzir(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  if (/database error saving new user/i.test(msg)) return 'Só e-mails do domínio da empresa podem criar conta.';
  if (/already registered/i.test(msg)) return 'Este e-mail já tem conta. Entre com a senha.';
  if (/password should be at least/i.test(msg)) return 'A senha precisa de pelo menos 8 caracteres.';
  if (/email not confirmed/i.test(msg)) return 'Confirme seu e-mail antes de entrar.';
  if (/rate limit/i.test(msg)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
  return msg;
}

async function tokenDeAcesso(): Promise<string> {
  const s = lerSessao();
  if (!s) throw new ErroApi(401, 'Entre com seu e-mail e senha.');
  if (s.expiraEm - 60 > Date.now() / 1000) return s.acesso;
  try {
    const n = await pedir<{ access_token: string; refresh_token: string; expires_in: number }>(
      '/auth/v1/token?grant_type=refresh_token',
      { method: 'POST', body: JSON.stringify({ refresh_token: s.renovar }) },
    );
    guardarSessao({ acesso: n.access_token, renovar: n.refresh_token, expiraEm: Math.floor(Date.now() / 1000) + n.expires_in });
    return n.access_token;
  } catch {
    guardarSessao(null);
    throw new ErroApi(401, 'Sua sessão expirou. Entre de novo.');
  }
}

async function usuarioAtual(): Promise<Usuario> {
  const acesso = await tokenDeAcesso();
  const u = await pedir<{ id: string; email: string }>('/auth/v1/user', {}, acesso);
  const perfis = await pedir<{ nome: string; aprovado: boolean; papel: 'qa' | 'admin' }[]>(
    `/rest/v1/perfis?id=eq.${encodeURIComponent(u.id)}&select=nome,aprovado,papel`,
    {},
    acesso,
  );
  const perfil = perfis[0];
  if (!perfil?.aprovado) {
    throw new ErroApi(403, 'Sua conta foi criada e está aguardando a aprovação de um administrador.');
  }
  return { id: 0, nome: perfil.nome || u.email, email: u.email, papel: perfil.papel };
}

/** Chama a Edge Function que fala com o GitHub no nome da equipe. */
async function funcao<T>(corpo: Record<string, unknown>): Promise<T> {
  return pedir<T>('/functions/v1/github', { method: 'POST', body: JSON.stringify(corpo) }, await tokenDeAcesso());
}

export async function criarConta(nome: string, email: string, senha: string): Promise<void> {
  await pedir('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ email, password: senha, data: { nome } }) });
}

export const apiSupabase = {
  eu: async () => ({ usuario: await usuarioAtual() }),
  entrar: async (c: Credenciais) => {
    if (!('email' in c)) throw new ErroApi(400, 'Entre com e-mail e senha.');
    const n = await pedir<{ access_token: string; refresh_token: string; expires_in: number }>(
      '/auth/v1/token?grant_type=password',
      { method: 'POST', body: JSON.stringify({ email: c.email, password: c.senha }) },
    );
    guardarSessao({ acesso: n.access_token, renovar: n.refresh_token, expiraEm: Math.floor(Date.now() / 1000) + n.expires_in });
    try {
      return { usuario: await usuarioAtual() };
    } catch (e) {
      guardarSessao(null); // conta ainda não aprovada: não deixa sessão guardada
      throw e;
    }
  },
  sair: async () => {
    const s = lerSessao();
    guardarSessao(null);
    if (s) await pedir('/auth/v1/logout', { method: 'POST' }, s.acesso).catch(() => undefined);
  },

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

  casos: (): Promise<CatalogoCasos> => montarCatalogo(funcao<{ branches: string[] }>({ acao: 'branches' }).then((r) => r.branches)),
  execucoes: async () => {
    const r = await funcao<{ workflow_runs: RunGithub[] }>({ acao: 'execucoes' });
    return { execucoes: r.workflow_runs.map(montarExecucao) };
  },
  disparar: async (nova: NovaExecucao) => {
    await funcao<{ ok: true }>({ acao: 'disparar', produto: nova.produto, tags: nova.tags, caso: nova.caso, branch: nova.branch });
    return { ok: true as const };
  },
};
