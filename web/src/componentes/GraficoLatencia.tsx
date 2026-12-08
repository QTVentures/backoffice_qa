import { useMemo, useRef, useState } from 'react';
import type { PontoLatencia } from '../api/tipos';
import { useDica } from './Dica';

const L = 640;
const A = 180;
const M = { topo: 10, dir: 8, base: 22, esq: 40 };

/** Área de latência (uma série, então sem legenda). Checagens com falha viram marcas vermelhas na base. */
export function GraficoLatencia({ pontos }: { pontos: PontoLatencia[] }) {
  const { mostrar, esconder, elemento } = useDica();
  const ref = useRef<SVGSVGElement>(null);
  const [foco, setFoco] = useState<number | null>(null);

  const g = useMemo(() => {
    if (pontos.length < 2) return null;
    const t = pontos.map((p) => new Date(p.em).getTime());
    const t0 = t[0];
    const t1 = t[t.length - 1];
    const maxMs = Math.max(200, ...pontos.map((p) => p.ms ?? 0));
    const teto = Math.ceil(maxMs / 250) * 250;
    const x = (v: number) => M.esq + ((v - t0) / (t1 - t0 || 1)) * (L - M.esq - M.dir);
    const y = (ms: number) => M.topo + (1 - ms / teto) * (A - M.topo - M.base);
    let linha = '';
    let area = '';
    let aberto = false;
    let inicioX = 0;
    pontos.forEach((p, i) => {
      if (p.ms == null) {
        if (aberto) area += `L${x(t[i - 1])},${y(0)}L${inicioX},${y(0)}Z`;
        aberto = false;
        return;
      }
      const px = x(t[i]);
      const py = y(p.ms);
      if (!aberto) {
        linha += `M${px},${py}`;
        area += `M${px},${py}`;
        inicioX = px;
        aberto = true;
      } else {
        linha += `L${px},${py}`;
        area += `L${px},${py}`;
      }
    });
    if (aberto) area += `L${x(t[t.length - 1])},${y(0)}L${inicioX},${y(0)}Z`;
    const marcasY = [0, teto / 2, teto];
    const horas = [0, 0.25, 0.5, 0.75, 1].map((f) => t0 + f * (t1 - t0));
    return { x, y, t, linha, area, marcasY, horas };
  }, [pontos]);

  if (!g) return <div className="vazio">Ainda não há checagens suficientes para o gráfico.</div>;

  function mover(e: React.MouseEvent<SVGSVGElement>) {
    const caixa = ref.current!.getBoundingClientRect();
    const xv = ((e.clientX - caixa.left) / caixa.width) * L;
    let melhor = 0;
    g!.t.forEach((v, i) => {
      if (Math.abs(g!.x(v) - xv) < Math.abs(g!.x(g!.t[melhor]) - xv)) melhor = i;
    });
    setFoco(melhor);
    const p = pontos[melhor];
    mostrar(e.clientX, e.clientY, (
      <>
        <strong>{new Date(p.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</strong>
        {p.ok ? `${p.ms} ms` : 'Falhou'}
      </>
    ));
  }

  const pf = foco != null ? pontos[foco] : null;

  return (
    <div className="grafico">
      <svg ref={ref} viewBox={`0 0 ${L} ${A}`} onMouseMove={mover} onMouseLeave={() => { setFoco(null); esconder(); }} role="img" aria-label="Latência das checagens no período">
        <defs>
          <linearGradient id="grad-latencia" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--ok)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--ok)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {g.marcasY.map((v) => (
          <g key={v}>
            <line className="grade-linha" x1={M.esq} x2={L - M.dir} y1={g.y(v)} y2={g.y(v)} />
            <text className="eixo" x={M.esq - 8} y={g.y(v) + 3.5} textAnchor="end">{v} ms</text>
          </g>
        ))}
        {g.horas.map((v) => (
          <text key={v} className="eixo" x={g.x(v)} y={A - 4} textAnchor="middle">
            {new Date(v).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </text>
        ))}
        <path d={g.area} fill="url(#grad-latencia)" />
        <path d={g.linha} fill="none" stroke="var(--ok)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {pontos.map((p, i) => !p.ok && <rect key={i} x={g.x(g.t[i]) - 2} y={g.y(0) - 8} width={4} height={8} rx={2} fill="var(--erro)" />)}
        {pf && foco != null && (
          <>
            <line x1={g.x(g.t[foco])} x2={g.x(g.t[foco])} y1={M.topo} y2={g.y(0)} stroke="var(--texto-3)" strokeDasharray="3 3" />
            {pf.ms != null && <circle cx={g.x(g.t[foco])} cy={g.y(pf.ms)} r={4.5} fill="var(--ok)" stroke="var(--superficie-1)" strokeWidth={2} />}
          </>
        )}
      </svg>
      {elemento}
    </div>
  );
}
