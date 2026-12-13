import { MODO } from '../config/ambiente';
import { dataHora, duracao } from '../api/formato';
import type { Execucao } from '../api/tipos';
import { api } from '../api/cliente';
import { useDados } from '../api/useDados';
import { Icone } from '../componentes/Icone';
import { Topo } from '../componentes/Layout';
import { ResumoTestes } from '../componentes/ResumoTestes';
import { SeloExecucao } from '../componentes/Selo';

const ORIGEM: Record<Execucao['origem'], string> = {
  manual: 'Manual',
  agendado: 'Agendado',
  push: 'Push',
  pr: 'Pull request',
};

export function Historico() {
  const execucoes = useDados(() => api.execucoes(), 15_000);
  const lista = execucoes.dados?.execucoes ?? [];

  return (
    <>
      <Topo titulo="Histórico" descricao="Tudo que já rodou no GitHub Actions do automation_qa, do mais recente para o mais antigo.">
        <button className="botao" onClick={execucoes.recarregar}><Icone nome="atualizar" />Atualizar</button>
      </Topo>

      <div className="grade">
        <section className="cartao" style={{ padding: '14px 6px' }}>
          <div className="cartao-cabeca" style={{ padding: '0 12px' }}>
            <h2>Execuções recentes</h2>
            <span className="sub">atualiza sozinho a cada 15 segundos</span>
          </div>
          {execucoes.erro && <div className="aviso erro" style={{ margin: '0 12px 12px' }}>{execucoes.erro}</div>}
          <table className="tabela">
            <thead>
              <tr>
                <th>Execução</th>
                <th>Status</th>
                {MODO === 'api' && <th className="ocultar-mobile">Resultado</th>}
                <th className="ocultar-mobile">Origem</th>
                <th className="num ocultar-mobile">Duração</th>
                <th className="num">Relatório</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((e) => (
                <tr key={e.id}>
                  <td>
                    <div style={{ fontWeight: 500 }}>#{e.numero} <span className="mono fraco">{e.filtro ?? 'tudo'}</span></div>
                    <div className="fraco" style={{ fontSize: 12 }}>
                      {dataHora(e.inicio)} · <span className="mono">{e.branch}</span>{e.disparadoPor ? ` · ${e.disparadoPor}` : ''}
                    </div>
                  </td>
                  <td><SeloExecucao status={e.status} /></td>
                  {MODO === 'api' && <td className="ocultar-mobile"><ResumoTestes resumo={e.resumo} /></td>}
                  <td className="medio sem-quebra ocultar-mobile">{ORIGEM[e.origem]}</td>
                  <td className="num mono ocultar-mobile">{duracao(e.duracaoS)}</td>
                  <td className="num">
                    <div style={{ display: 'inline-flex', gap: 4 }}>
                      {e.relatorioDisponivel && (
                        <a className="botao fantasma" style={{ height: 30, padding: '0 8px' }} href={e.urlRelatorio} target="_blank" rel="noreferrer" title={MODO === 'github' ? 'Relatório do Playwright (artifact no GitHub)' : 'Abrir relatório do Playwright'} aria-label="Abrir relatório do Playwright">
                          <Icone nome="relatorio" />
                        </a>
                      )}
                      <a className="botao fantasma" style={{ height: 30, padding: '0 8px' }} href={e.urlGithub} target="_blank" rel="noreferrer" title="Abrir no GitHub" aria-label="Abrir no GitHub">
                        <Icone nome="externo" />
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!execucoes.carregando && !lista.length && <div className="vazio">Nenhuma execução encontrada no GitHub Actions.</div>}
        </section>
      </div>
    </>
  );
}
