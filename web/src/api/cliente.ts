import type { App, Catalogo, Execucao, Incidente, NovaExecucao, PontoLatencia, Usuario } from './tipos';

export class ErroApi extends Error {
  constructor(public status: number, mensagem: string) {
    super(mensagem);
  }
}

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

export const api = {
  eu: () => chamar<{ usuario: Usuario }>('/auth/eu'),
  entrar: (email: string, senha: string) => enviar<{ usuario: Usuario }>('/auth/entrar', { email, senha }),
  sair: () => enviar<void>('/auth/sair'),

  apps: () => chamar<{ apps: App[] }>('/apps'),
  latencia: (appId: number, horas = 24) => chamar<{ pontos: PontoLatencia[] }>(`/apps/${appId}/latencia?horas=${horas}`),
  incidentes: () => chamar<{ incidentes: Incidente[] }>('/incidentes'),

  catalogo: () => chamar<Catalogo>('/catalogo'),
  execucoes: () => chamar<{ execucoes: Execucao[] }>('/execucoes'),
  disparar: (nova: NovaExecucao) => enviar<{ ok: true }>('/execucoes', nova),
  urlRelatorio: (id: number) => `/api/execucoes/${id}/relatorio/`,
};
