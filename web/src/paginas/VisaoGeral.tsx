import { Link } from 'react-router-dom';
import { api } from '../api/cliente';
import { dataHora, duracao, haQuanto, porcentagem } from '../api/formato';
import { useDados } from '../api/useDados';
import { BarrasUptime } from '../componentes/BarrasUptime';
import { Icone } from '../componentes/Icone';
import { Topo } from '../componentes/Layout';
import { ResumoTestes } from '../componentes/ResumoTestes';
import { SeloApp, SeloExecucao } from '../componentes/Selo';

export function VisaoGeral() {
  const apps = useDados(() => api.apps(), 60_000);
  const execucoes = useDados(() => api.execucoes(), 30_000);
  const incidentes = useDados(() => api.incidentes(), 60_000);

  const lista = apps.dados?.apps ?? [];
  const noAr = lista.filter((a) => a.status === 'no_ar' || a.status === 'lento').length;
  const comUptime = lista.filter((a) => a.uptime30d != null);
  const mediaUptime = comUptime.length ? comUptime.reduce((s, a) => s + a.uptime30d!, 0) / comUptime.length : null;
  const abertos = (incidentes.dados?.incidentes ?? []).filter((i) => !i.fim).length;
  const ultima = execucoes.dados?.execucoes[0];

  return (
    <>
      <Topo titulo="Visão geral" descricao="Como estão as aplicações e a última rodada de testes." />

      <div className="grade grade-kpi" style={{ marginBottom: 16 }}>
        <div className="cartao kpi">
          <div className="rotulo"><Icone nome="uptime" tamanho={15} />Aplicações no ar</div>
          <div className="valor">{apps.carregando ? '—' : `${noAr}/${lista.length}`}</div>
          <div className="detalhe">checagem a cada 5 min</div>
        </div>
        <div className="cartao kpi">
          <div className="rotulo"><Icone nome="ok" tamanho={15} />Uptime médio (30 dias)</div>
          <div className="valor">{porcentagem(mediaUptime)}</div>
          <div className="detalhe">média entre as aplicações</div>
        </div>
        <div className="cartao kpi">
          <div className="rotulo"><Icone nome="alerta" tamanho={15} />Incidentes abertos</div>
          <div className="valor" style={{ color: abertos ? 'var(--erro)' : undefined }}>{incidentes.carregando ? '—' : abertos}</div>
          <div className="detalhe">{abertos ? 'veja em Uptime' : 'nenhuma queda agora'}</div>
        </div>
        <div className="cartao kpi">
          <div className="rotulo"><Icone nome="execucoes" tamanho={15} />Última execução</div>
          <div className="valor" style={{ fontSize: 18, marginTop: 14 }}>{ultima ? <SeloExecucao status={ultima.status} /> : '—'}</div>
          <div className="detalhe">{ultima ? `${haQuanto(ultima.inicio)} · ${ultima.filtro ?? 'tudo'}` : 'nenhuma ainda'}</div>
        </div>
      </div>

      <div className="grade grade-2">
        <section className="cartao">
          <div className="cartao-cabeca">
            <h2>Aplicações</h2>
            <Link to="/uptime" className="sub">ver detalhes →</Link>
          </div>
          {apps.erro && <div className="aviso erro">{apps.erro}</div>}
          {apps.carregando && <div className="esqueleto" />}
          <div className="grade" style={{ gap: 18 }}>
            {lista.map((a) => (
              <div key={a.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 12 }}>
                  <div>
                    <div className="app-nome">{a.nome}</div>
                    <div className="app-url">{a.url.replace(/^https?:\/\//, '')}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <span className="medio num ocultar-mobile">{porcentagem(a.uptime30d)}</span>
                    <SeloApp status={a.status} />
                  </div>
                </div>
                <BarrasUptime dias={a.dias} nome={a.nome} />
              </div>
            ))}
            {!apps.carregando && !lista.length && <div className="vazio">Nenhuma aplicação cadastrada.</div>}
          </div>
        </section>

        <section className="cartao">
          <div className="cartao-cabeca">
            <h2>Execuções recentes</h2>
            <Link to="/execucoes" className="sub">rodar testes →</Link>
          </div>
          {execucoes.erro && <div className="aviso erro">{execucoes.erro}</div>}
          <table className="tabela">
            <tbody>
              {(execucoes.dados?.execucoes ?? []).slice(0, 7).map((e) => (
                <tr key={e.id}>
                  <td>
                    <div style={{ fontWeight: 500 }}>#{e.numero} <span className="fraco mono">{e.filtro ?? 'tudo'}</span></div>
                    <div className="fraco" style={{ fontSize: 12 }}>{dataHora(e.inicio)} · {duracao(e.duracaoS)}</div>
                  </td>
                  <td><ResumoTestes resumo={e.resumo} /></td>
                  <td className="num"><SeloExecucao status={e.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!execucoes.carregando && !execucoes.dados?.execucoes.length && <div className="vazio">Nenhuma execução ainda.</div>}
        </section>
      </div>
    </>
  );
}
