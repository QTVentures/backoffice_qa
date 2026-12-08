import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ErroApi } from './cliente';
import type { Credenciais, Usuario } from './tipos';

interface ValorSessao {
  usuario: Usuario | null;
  carregando: boolean;
  entrar: (credenciais: Credenciais) => Promise<void>;
  sair: () => Promise<void>;
}

const Contexto = createContext<ValorSessao | null>(null);

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    api
      .eu()
      .then((r) => setUsuario(r.usuario))
      .catch((e) => {
        if (!(e instanceof ErroApi && e.status === 401)) console.error(e);
      })
      .finally(() => setCarregando(false));
  }, []);

  const valor: ValorSessao = {
    usuario,
    carregando,
    entrar: async (credenciais) => setUsuario((await api.entrar(credenciais)).usuario),
    sair: async () => {
      await api.sair().catch(() => undefined);
      setUsuario(null);
    },
  };
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao() {
  const v = useContext(Contexto);
  if (!v) throw new Error('useSessao fora do ProvedorSessao');
  return v;
}
