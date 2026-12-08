import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/cliente';
import { dataHora, duracao } from '../api/formato';
import type { Execucao } from '../api/tipos';
import { useDados } from '../api/useDados';
import { Icone } from '../componentes/Icone';
import { Topo } from '../componentes/Layout';
import { MODO } from '../config/ambiente';
import { ResumoTestes } from '../componentes/ResumoTestes';
import { SeloExecucao } from '../componentes/Selo';

const ORIGEM: Record<Execucao['origem'], string> = {
  manual: 'Manual',
  agendado: 'Agendado',
  push: 'Push',
  pr: 'Pull request',
};

function NovaExecucao({ aoDisparar }: { aoDisparar: () => void }) {
  const catalogo = useDados(() => api.catalogo());
  const [produto, setProduto] = useState<string | null>(null);
  const [tag, setTag] = useState('@smoke');
  const [branch, setBranch] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [retorno, setRetorno] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  useEffect(() => {
    if (!branch && catalogo.dados?.branches.length) setBranch(catalogo.dados.branches[0]);
  }, [catalogo.dados, branch]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setRetorno(null);
    try {
      await api.disparar({ produto, tag, branch });
      setRetorno({ tipo: 'ok', texto: 'Execução enviada ao GitHub Actions. Ela aparece na lista em alguns segundos.' });
      aoDisparar();
    } catch (err) {
      setRetorno({ tipo: 'erro', texto: err instanceof Error ? err.message : 'Não foi possível disparar.' });
    } finally {
      setEnviando(false);
    }
  }

  const c = catalogo.dados;
  return (
    <section className="cartao">
      <div className="cartao-cabeca">
        <h2>Rodar testes</h2>
        <span className="sub">GitHub Actions</span>
      </div>
      {catalogo.erro && <div className="aviso erro">{catalogo.erro}</div>}
      {retorno && <div className={`aviso ${retorno.tipo}`} role="status">{retorno.texto}</div>}
      <form onSubmit={enviar}>
        <div className="campo">
          <label id="rotulo-produto">Produto</label>
          <div className="pilulas" role="group" aria-labelledby="rotulo-produto">
            <button type="button" className="pilula" aria-pressed={produto === null} onClick={() => setProduto(null)}>Todos</button>
            {c?.produtos.map((p) => (
              <button key={p.id} type="button" className="pilula" aria-pressed={produto === p.id} onClick={() => setProduto(p.id)}>{p.nome}</button>
            ))}
          </div>
        </div>
        <div className="campo">
          <label htmlFor="tag">Suíte</label>
          <select id="tag" className="entrada" value={tag} onChange={(e) => setTag(e.target.value)}>
            {c?.tags.map((t) => <option key={t.tag} value={t.tag}>{t.tag} — {t.descricao}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="branch">Branch do automation_qa</label>
          <select id="branch" className="entrada" value={branch} onChange={(e) => setBranch(e.target.value)}>
            {c?.branches.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <button className="botao primario largo" disabled={enviando || !c || !branch}>
          <Icone nome="execucoes" />
          {enviando ? 'Disparando…' : 'Disparar execução'}
        </button>
      </form>
    </section>
  );
}

export function Execucoes() {
  const execucoes = useDados(() => api.execucoes(), 15_000);
  const lista = execucoes.dados?.execucoes ?? [];

  return (
    <>
      <Topo titulo="Execuções" descricao="Testes E2E do automation_qa rodando no GitHub Actions: manuais, agendados e de PR.">
        <button className="botao" onClick={execucoes.recarregar}><Icone nome="atualizar" />Atualizar</button>
      </Topo>

      <div className="grade grade-2">
        <section className="cartao" style={{ padding: '14px 6px' }}>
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
        <NovaExecucao aoDisparar={() => window.setTimeout(execucoes.recarregar, 4000)} />
      </div>
    </>
  );
}
