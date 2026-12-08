import { useEffect, useState } from 'react';
import { api } from '../api/cliente';
import { dataHora, haQuanto, porcentagem } from '../api/formato';
import { useDados } from '../api/useDados';
import { BarrasUptime } from '../componentes/BarrasUptime';
import { GraficoLatencia } from '../componentes/GraficoLatencia';
import { Icone } from '../componentes/Icone';
import { Topo } from '../componentes/Layout';
import { SeloApp } from '../componentes/Selo';

const PERIODOS = [
  { horas: 6, rotulo: '6h' },
  { horas: 24, rotulo: '24h' },
  { horas: 24 * 7, rotulo: '7 dias' },
];

function duracaoIncidente(inicio: string, fim: string | null) {
  const min = Math.round(((fim ? new Date(fim) : new Date()).getTime() - new Date(inicio).getTime()) / 60000);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h ${min % 60}min`;
}

export function Uptime() {
  const apps = useDados(() => api.apps(), 60_000);
  const incidentes = useDados(() => api.incidentes(), 60_000);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [horas, setHoras] = useState(24);

  const lista = apps.dados?.apps ?? [];
  useEffect(() => {
    if (selecionado == null && lista.length) setSelecionado(lista[0].id);
  }, [lista, selecionado]);
  const app = lista.find((a) => a.id === selecionado) ?? null;

  const latencia = useDados(() => (selecionado == null ? Promise.resolve({ pontos: [] }) : api.latencia(selecionado, horas)), 60_000);
  useEffect(() => {
    latencia.recarregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selecionado, horas]);

  return (
    <>
      <Topo titulo="Uptime" descricao="Checagem HTTP de cada aplicação a cada 5 minutos, com histórico de 90 dias.">
        <button className="botao" onClick={() => { apps.recarregar(); incidentes.recarregar(); latencia.recarregar(); }}>
          <Icone nome="atualizar" />Atualizar
        </button>
      </Topo>

      {apps.erro && <div className="aviso erro">{apps.erro}</div>}

      <div className="grade grade-2">
        <section className="cartao" style={{ padding: '14px 6px' }}>
          <table className="tabela">
            <thead>
              <tr>
                <th>Aplicação</th>
                <th>Status</th>
                <th className="num">Resposta</th>
                <th className="num ocultar-mobile">24h</th>
                <th className="num">30 dias</th>
                <th className="num ocultar-mobile">Checado</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((a) => (
                <tr key={a.id} className={`clicavel${a.id === selecionado ? ' selecionada' : ''}`} onClick={() => setSelecionado(a.id)}>
                  <td>
                    <div className="app-nome">{a.nome}</div>
                    <div className="app-url">{a.url.replace(/^https?:\/\//, '')}</div>
                  </td>
                  <td><SeloApp status={a.status} /></td>
                  <td className="num mono">{a.latenciaMs != null ? `${a.latenciaMs} ms` : '—'}</td>
                  <td className="num ocultar-mobile">{porcentagem(a.uptime24h)}</td>
                  <td className="num">{porcentagem(a.uptime30d)}</td>
                  <td className="num fraco ocultar-mobile">{haQuanto(a.ultimaChecagem)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!apps.carregando && !lista.length && <div className="vazio">Nenhuma aplicação cadastrada. Veja <span className="mono">api/sql/apps.sql</span>.</div>}
        </section>

        <div className="grade">
          <section className="cartao">
            <div className="cartao-cabeca">
              <div>
                <h2>{app?.nome ?? 'Selecione uma aplicação'}</h2>
                {app && (
                  <a className="sub" href={app.url} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                    {app.url} <Icone nome="externo" tamanho={12} />
                  </a>
                )}
              </div>
              <div className="pilulas" role="group" aria-label="Período">
                {PERIODOS.map((p) => (
                  <button key={p.horas} className="pilula" aria-pressed={horas === p.horas} onClick={() => setHoras(p.horas)}>{p.rotulo}</button>
                ))}
              </div>
            </div>
            <div className="fraco" style={{ fontSize: 12, marginBottom: 8 }}>Tempo de resposta (ms). Marcas vermelhas na base são checagens que falharam.</div>
            <GraficoLatencia pontos={latencia.dados?.pontos ?? []} />
            {app && (
              <div style={{ marginTop: 18 }}>
                <div className="fraco" style={{ fontSize: 12, marginBottom: 8 }}>Últimos 30 dias</div>
                <BarrasUptime dias={app.dias} nome={app.nome} />
              </div>
            )}
          </section>

          <section className="cartao">
            <div className="cartao-cabeca">
              <h2>Incidentes</h2>
              <span className="sub">últimos 30 dias</span>
            </div>
            {(incidentes.dados?.incidentes ?? []).slice(0, 8).map((i) => (
              <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderTop: '1px solid var(--borda)' }}>
                <div>
                  <div style={{ fontWeight: 500 }}>{i.appNome}</div>
                  <div className="fraco" style={{ fontSize: 12 }}>{i.motivo}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  {i.fim ? <span className="selo neutro"><Icone nome="ok" />Resolvido</span> : <span className="selo erro"><Icone nome="erro" />Em andamento</span>}
                  <div className="fraco" style={{ fontSize: 12, marginTop: 4 }}>{dataHora(i.inicio)} · {duracaoIncidente(i.inicio, i.fim)}</div>
                </div>
              </div>
            ))}
            {!incidentes.carregando && !incidentes.dados?.incidentes.length && <div className="vazio">Nenhuma queda registrada.</div>}
          </section>
        </div>
      </div>
    </>
  );
}
