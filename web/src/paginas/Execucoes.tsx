import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../api/cliente';
import { haQuanto } from '../api/formato';
import type { Caso } from '../api/tipos';
import { useDados } from '../api/useDados';
import { Icone } from '../componentes/Icone';
import { Topo } from '../componentes/Layout';
import { PRODUTOS } from '../config/ambiente';
import { ajudaTag, nomeTag, TIPOS } from '../config/rotulos';

function CasosDoProduto({ produto }: { produto: string }) {
  const catalogo = useDados(() => api.casos(), 5 * 60_000);
  const [tipo, setTipo] = useState<string | null>(null);
  const [modulo, setModulo] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [branch, setBranch] = useState('');
  const [rodando, setRodando] = useState<string | null>(null); // título do caso, ou '*' para todos
  const [retorno, setRetorno] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  const c = catalogo.dados;
  useEffect(() => {
    if (!branch && c?.branches.length) setBranch(c.branches[0]);
  }, [c, branch]);
  // Trocou de produto no menu: filtros e mensagens do produto anterior não valem mais.
  useEffect(() => { setTipo(null); setModulo(null); setBusca(''); setRetorno(null); }, [produto]);

  const nomeProduto = PRODUTOS.find((p) => p.id === produto)?.nome ?? produto;
  const doProduto = useMemo(() => (c?.casos ?? []).filter((x) => x.produto === produto), [c, produto]);

  // Tipos conhecidos (smoke, regressivo...) e módulos. Tag de módulo só entra se aparecer em 2 casos ou
  // mais: as que aparecem uma vez são, em geral, um "@alguém" no título do teste e não uma categoria.
  const { tipos, modulos } = useMemo(() => {
    const contagem = new Map<string, number>();
    for (const x of doProduto) for (const t of new Set(x.tags)) contagem.set(t, (contagem.get(t) ?? 0) + 1);
    contagem.delete(produto);
    const todas = [...contagem.entries()];
    return {
      tipos: Object.keys(TIPOS).filter((t) => contagem.has(t)).map((t) => [t, contagem.get(t)!] as const),
      modulos: todas.filter(([t, n]) => !(t in TIPOS) && n >= 2).sort((a, b) => nomeTag(a[0]).localeCompare(nomeTag(b[0]), 'pt-BR')),
    };
  }, [doProduto, produto]);

  const escolhidas = useMemo(() => [tipo, modulo].filter((t): t is string => !!t), [tipo, modulo]);
  const filtrados = useMemo(() => doProduto.filter((x) => escolhidas.every((t) => x.tags.includes(t))), [doProduto, escolhidas]);
  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return q ? filtrados.filter((x) => `${x.id ?? ''} ${x.titulo} ${x.grupo}`.toLowerCase().includes(q)) : filtrados;
  }, [filtrados, busca]);
  const grupos = useMemo(() => {
    const mapa = new Map<string, Caso[]>();
    for (const x of visiveis) mapa.set(x.grupo || 'Sem grupo', [...(mapa.get(x.grupo || 'Sem grupo') ?? []), x]);
    return [...mapa.entries()];
  }, [visiveis]);

  async function rodar(caso: Caso | null) {
    setRodando(caso ? caso.tituloCompleto : '*');
    setRetorno(null);
    try {
      await api.disparar({ produto, tags: caso ? [] : escolhidas, caso: caso ? caso.tituloCompleto : null, branch });
      const quais = escolhidas.map(nomeTag).join(' + ');
      setRetorno({
        tipo: 'ok',
        texto: caso
          ? `Caso ${caso.id ?? caso.titulo} enviado ao GitHub Actions (${branch}).`
          : `${nomeProduto}${quais ? ` · ${quais}` : ''}: ${filtrados.length} casos enviados ao GitHub Actions (${branch}).`,
      });
    } catch (err) {
      setRetorno({ tipo: 'erro', texto: err instanceof Error ? err.message : 'Não foi possível disparar.' });
    } finally {
      setRodando(null);
    }
  }

  const chip = (tag: string, n: number, atual: string | null, mudar: (t: string | null) => void) => (
    <button key={tag} className="pilula" aria-pressed={atual === tag} title={ajudaTag(tag)} onClick={() => mudar(atual === tag ? null : tag)}>
      {nomeTag(tag)} <span className="contagem">{n}</span>
    </button>
  );

  return (
    <section className="cartao">
      <div className="cartao-cabeca" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2>Casos de teste · {nomeProduto}</h2>
          <span className="sub">
            Rode um caso ou todos de uma vez. {c?.geradoEm && <>Lista atualizada {haQuanto(c.geradoEm)}.</>}
          </span>
        </div>
        <div className="acoes">
          <label className="sr-only" htmlFor="branch">Branch do automation_qa</label>
          <select id="branch" className="entrada compacta" value={branch} onChange={(e) => setBranch(e.target.value)} title="Branch do automation_qa">
            {c?.branches.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <button className="botao primario" disabled={!c || !filtrados.length || rodando !== null || !branch} onClick={() => rodar(null)}>
            <Icone nome="execucoes" />
            {rodando === '*' ? 'Disparando…' : `${escolhidas.length ? 'Rodar filtrados' : 'Rodar todos'}${filtrados.length ? ` (${filtrados.length})` : ''}`}
          </button>
        </div>
      </div>

      {catalogo.erro && <div className="aviso erro">{catalogo.erro}</div>}
      {retorno && (
        <div className={`aviso ${retorno.tipo}`} role="status">
          {retorno.texto}{' '}
          {retorno.tipo === 'ok' && <Link to="/historico">Acompanhar no Histórico</Link>}
        </div>
      )}

      {c && !doProduto.length && !catalogo.carregando && (
        <div className="vazio">
          Ainda não há casos de {nomeProduto} na lista. Rode o workflow <strong>Casos de teste</strong> na aba Actions do backoffice_qa e atualize esta página.
        </div>
      )}

      {doProduto.length > 0 && (
        <>
          <div className="filtros-grupos">
            {tipos.length > 0 && (
              <div className="filtro-linha">
                <span className="filtro-rotulo" id="rot-tipo">Tipo de teste</span>
                <div className="pilulas" role="group" aria-labelledby="rot-tipo">
                  {tipos.map(([t, n]) => chip(t, n, tipo, setTipo))}
                </div>
              </div>
            )}
            {modulos.length > 0 && (
              <div className="filtro-linha">
                <span className="filtro-rotulo" id="rot-modulo">Módulo</span>
                <div className="pilulas" role="group" aria-labelledby="rot-modulo">
                  {modulos.map(([t, n]) => chip(t, n, modulo, setModulo))}
                </div>
              </div>
            )}
          </div>
          <div className="barra-filtros">
            <input className="entrada compacta" type="search" placeholder="Buscar por ID ou nome do caso" aria-label="Buscar caso" value={busca} onChange={(e) => setBusca(e.target.value)} />
            {(tipo || modulo) && <button className="botao fantasma" onClick={() => { setTipo(null); setModulo(null); }}>Limpar filtros</button>}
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
  const { produto } = useParams();
  const atual = PRODUTOS.find((p) => p.id === produto);
  if (!atual) return <Navigate to={`/execucoes/${PRODUTOS[0].id}`} replace />;
  return (
    <>
      <Topo titulo={`Execuções · ${atual.nome}`} descricao="Escolha os casos de teste do produto e rode no GitHub Actions. O resultado fica no Histórico." />
      <div className="grade">
        <CasosDoProduto produto={atual.id} />
      </div>
    </>
  );
}
