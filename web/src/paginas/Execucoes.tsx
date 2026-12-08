import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/cliente';
import { dataHora, duracao, haQuanto } from '../api/formato';
import type { Caso, Execucao } from '../api/tipos';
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

// Tags de suíte vêm primeiro; o resto são módulos do produto, em ordem alfabética.
const SUITES = ['smoke', 'regressivo', 'stage'];

function CasosDeTeste({ aoDisparar }: { aoDisparar: () => void }) {
  const catalogo = useDados(() => api.casos(), 5 * 60_000);
  const [produto, setProduto] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [branch, setBranch] = useState('');
  const [rodando, setRodando] = useState<string | null>(null); // título do caso, ou '*' para todos
  const [retorno, setRetorno] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  const c = catalogo.dados;
  useEffect(() => {
    if (!produto && c?.produtos.length) setProduto(c.produtos[0].id);
    if (!branch && c?.branches.length) setBranch(c.branches[0]);
  }, [c, produto, branch]);

  const doProduto = useMemo(() => (c?.casos ?? []).filter((x) => x.produto === produto), [c, produto]);
  const tags = useMemo(() => [...new Set(doProduto.flatMap((x) => x.tags))].filter((t) => t !== produto).sort((a, b) => (SUITES.indexOf(a) + 1 || 99) - (SUITES.indexOf(b) + 1 || 99) || a.localeCompare(b)), [doProduto, produto]);
  const comTag = useMemo(() => (tag ? doProduto.filter((x) => x.tags.includes(tag)) : doProduto), [doProduto, tag]);
  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return q ? comTag.filter((x) => `${x.id ?? ''} ${x.titulo} ${x.grupo}`.toLowerCase().includes(q)) : comTag;
  }, [comTag, busca]);
  const grupos = useMemo(() => {
    const mapa = new Map<string, Caso[]>();
    for (const x of visiveis) mapa.set(x.grupo || 'Sem grupo', [...(mapa.get(x.grupo || 'Sem grupo') ?? []), x]);
    return [...mapa.entries()];
  }, [visiveis]);

  async function rodar(caso: Caso | null) {
    if (!produto) return;
    setRodando(caso ? caso.tituloCompleto : '*');
    setRetorno(null);
    try {
      await api.disparar({ produto, tag: caso || !tag ? null : `@${tag}`, caso: caso ? caso.tituloCompleto : null, branch });
      const nome = produtoAtual?.nome ?? produto;
      setRetorno({
        tipo: 'ok',
        texto: caso
          ? `Caso ${caso.id ?? caso.titulo} enviado ao GitHub Actions (${branch}). Ele aparece em "Execuções recentes" em alguns segundos.`
          : `${nome}${tag ? ` · @${tag}` : ''}: ${comTag.length} casos enviados ao GitHub Actions (${branch}). Acompanhe em "Execuções recentes".`,
      });
      aoDisparar();
    } catch (err) {
      setRetorno({ tipo: 'erro', texto: err instanceof Error ? err.message : 'Não foi possível disparar.' });
    } finally {
      setRodando(null);
    }
  }

  const produtoAtual = c?.produtos.find((p) => p.id === produto);

  return (
    <section className="cartao">
      <div className="cartao-cabeca" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2>Rodar testes</h2>
          <span className="sub">
            Escolha o produto e rode um caso ou todos.{' '}
            {c?.geradoEm && <>Lista atualizada {haQuanto(c.geradoEm)}.</>}
          </span>
        </div>
        <div className="acoes">
          <label className="sr-only" htmlFor="branch">Branch do automation_qa</label>
          <select id="branch" className="entrada compacta" value={branch} onChange={(e) => setBranch(e.target.value)} title="Branch do automation_qa">
            {c?.branches.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <button className="botao primario" disabled={!c || !produto || !comTag.length || rodando !== null || !branch} onClick={() => rodar(null)}>
            <Icone nome="execucoes" />
            {rodando === '*' ? 'Disparando…' : `Rodar todos${comTag.length ? ` (${comTag.length})` : ''}`}
          </button>
        </div>
      </div>

      {catalogo.erro && <div className="aviso erro">{catalogo.erro}</div>}
      {retorno && <div className={`aviso ${retorno.tipo}`} role="status">{retorno.texto}</div>}

      <div className="pilulas produtos" role="tablist" aria-label="Produto">
        {c?.produtos.map((p) => (
          <button key={p.id} role="tab" aria-selected={produto === p.id} className="pilula grande" aria-pressed={produto === p.id} onClick={() => { setProduto(p.id); setTag(null); setBusca(''); }}>
            {p.nome}
            <span className="contagem">{c.casos.filter((x) => x.produto === p.id).length}</span>
          </button>
        ))}
      </div>

      {c && c.casos.length === 0 && !catalogo.carregando && (
        <div className="vazio">
          A lista de casos ainda não foi gerada. Rode o workflow <strong>Casos de teste</strong> na aba Actions do backoffice_qa e atualize esta página.
        </div>
      )}

      {c && c.casos.length > 0 && (
        <>
          <div className="barra-filtros">
            <input className="entrada compacta" type="search" placeholder="Buscar por ID ou nome do caso" aria-label="Buscar caso" value={busca} onChange={(e) => setBusca(e.target.value)} />
            <div className="pilulas" role="group" aria-label="Filtrar por tag">
              <button className="pilula" aria-pressed={tag === null} onClick={() => setTag(null)}>Todos</button>
              {tags.map((t) => (
                <button key={t} className="pilula" aria-pressed={tag === t} onClick={() => setTag(tag === t ? null : t)}>@{t}</button>
              ))}
            </div>
          </div>

          <div className="lista-casos">
            {grupos.map(([grupo, casos]) => (
              <div key={grupo}>
                <div className="grupo-casos">{grupo} <span className="fraco">· {casos.length}</span></div>
                {casos.map((x) => (
                  <div key={x.tituloCompleto} className="caso">
                    <span className="caso-id mono">{x.id ?? '—'}</span>
                    <span className="caso-titulo">
                      {x.titulo}
                      {x.projeto.endsWith('-stage') && <span className="selo neutro" style={{ marginLeft: 8 }}>stage</span>}
                    </span>
                    <button className="botao" style={{ height: 30, padding: '0 10px' }} disabled={rodando !== null || !branch} onClick={() => rodar(x)} aria-label={`Rodar ${x.id ?? x.titulo}`}>
                      <Icone nome="execucoes" tamanho={14} />
                      {rodando === x.tituloCompleto ? 'Enviando…' : 'Rodar'}
                    </button>
                  </div>
                ))}
              </div>
            ))}
            {!visiveis.length && <div className="vazio">Nenhum caso encontrado.</div>}
          </div>
        </>
      )}
    </section>
  );
}

export function Execucoes() {
  const execucoes = useDados(() => api.execucoes(), 15_000);
  const lista = execucoes.dados?.execucoes ?? [];

  return (
    <>
      <Topo titulo="Execuções" descricao="Rode os casos de teste do automation_qa e acompanhe o resultado no GitHub Actions.">
        <button className="botao" onClick={execucoes.recarregar}><Icone nome="atualizar" />Atualizar</button>
      </Topo>

      <div className="grade">
        <CasosDeTeste aoDisparar={() => window.setTimeout(execucoes.recarregar, 4000)} />

        <section className="cartao" style={{ padding: '14px 6px' }}>
          <div className="cartao-cabeca" style={{ padding: '0 12px' }}>
            <h2>Execuções recentes</h2>
            <span className="sub">atualiza sozinho</span>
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
