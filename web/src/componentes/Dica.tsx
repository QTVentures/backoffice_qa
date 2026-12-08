import { useState, type ReactNode } from 'react';

/** Dica flutuante que segue o ponteiro. Usada nas barras e no gráfico. */
export function useDica() {
  const [dica, setDica] = useState<{ x: number; y: number; conteudo: ReactNode } | null>(null);
  const elemento = dica ? (
    <div className="dica" role="tooltip" style={{ left: dica.x, top: dica.y }}>
      {dica.conteudo}
    </div>
  ) : null;
  return { mostrar: (x: number, y: number, conteudo: ReactNode) => setDica({ x, y, conteudo }), esconder: () => setDica(null), elemento };
}
