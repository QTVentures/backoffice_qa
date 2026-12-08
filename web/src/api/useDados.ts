import { useCallback, useEffect, useRef, useState } from 'react';

/** Busca dados e, se `intervaloMs` vier, atualiza sozinho enquanto a tela estiver aberta. */
export function useDados<T>(buscar: () => Promise<T>, intervaloMs?: number) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;

  const recarregar = useCallback(async () => {
    try {
      setDados(await buscarRef.current());
      setErro(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro inesperado.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    recarregar();
    if (!intervaloMs) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') recarregar();
    }, intervaloMs);
    return () => window.clearInterval(id);
  }, [recarregar, intervaloMs]);

  return { dados, erro, carregando, recarregar };
}
