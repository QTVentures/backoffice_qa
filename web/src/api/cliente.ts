import type { App, CatalogoCasos, Credenciais, Execucao, Incidente, NovaExecucao, PontoLatencia, Usuario } from './tipos';
import { MODO } from '../config/ambiente';
import { apiGithub } from './github';
import { apiSupabase } from './supabase';

import { ErroApi } from './erro';

export { ErroApi };

async function chamar<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const resposta = await fetch(`/api${caminho}`, {
    credentials: 'same-origin',
    ...init,
    headers: {
      Accept: 'application/json',
      // A API recusa escrita sem este cabeçalho: um formulário de outro site não consegue enviá-lo.
      'X-Requested-With': 'backoffice-qa',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  if (resposta.status === 204) return undefined as T;
  const corpo = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new ErroApi(resposta.status, corpo.erro ?? 'Não foi possível falar com o servidor.');
  return corpo as T;
}

const enviar = <T>(caminho: string, dados?: unknown) =>
  chamar<T>(caminho, { method: 'POST', body: JSON.stringify(dados ?? {}) });

/** API PHP (api/), para a hospedagem na HostGator. */
export const apiPhp = {
  eu: () => chamar<{ usuario: Usuario }>('/auth/eu'),
  entrar: (c: Credenciais) => {
    if (!('email' in c)) throw new ErroApi(400, 'Este servidor usa e-mail e senha.');
    return enviar<{ usuario: Usuario }>('/auth/entrar', { email: c.email, senha: c.senha });
  },
  sair: () => enviar<void>('/auth/sair'),

  apps: () => chamar<{ apps: App[] }>('/apps'),
  latencia: (appId: number, horas = 24) => chamar<{ pontos: PontoLatencia[] }>(`/apps/${appId}/latencia?horas=${horas}`),
  incidentes: () => chamar<{ incidentes: Incidente[] }>('/incidentes'),

  casos: () => chamar<CatalogoCasos>('/casos'),
  execucoes: () => chamar<{ execucoes: Execucao[] }>('/execucoes'),
  disparar: (nova: NovaExecucao) => enviar<{ ok: true }>('/execucoes', nova),
};

export type FonteDeDados = typeof apiPhp;

export const api: FonteDeDados = MODO === 'api' ? apiPhp : MODO === 'supabase' ? apiSupabase : apiGithub;
