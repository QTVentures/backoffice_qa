import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useSessao } from '../api/Sessao';
import { Icone, type NomeIcone } from './Icone';

const MENU: { para: string; rotulo: string; icone: NomeIcone }[] = [
  { para: '/', rotulo: 'Visão geral', icone: 'painel' },
  { para: '/uptime', rotulo: 'Uptime', icone: 'uptime' },
  { para: '/execucoes', rotulo: 'Execuções', icone: 'execucoes' },
];

const CHAVE_RECOLHIDA = 'testaai.menuRecolhido';

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
}

export function Layout() {
  const { usuario, sair } = useSessao();
  const [recolhida, setRecolhida] = useState(() => localStorage.getItem(CHAVE_RECOLHIDA) === '1');
  useEffect(() => localStorage.setItem(CHAVE_RECOLHIDA, recolhida ? '1' : '0'), [recolhida]);

  return (
    <div className={`casca${recolhida ? ' recolhida' : ''}`}>
      <aside className="lateral" aria-label="Menu principal">
        {usuario && (
          <div className="lateral-usuario" title={recolhida ? usuario.nome : undefined}>
            <span className="avatar">{iniciais(usuario.nome)}</span>
            <div style={{ minWidth: 0 }}>
              <div className="nome">{usuario.nome}</div>
              <div className="papel">{usuario.papel === 'admin' ? 'Administrador' : 'QA'}</div>
            </div>
          </div>
        )}
        <div className="secao-menu">Principal</div>
        <nav className="menu">
          {MENU.map((m) => (
            <NavLink
              key={m.para}
              to={m.para}
              end={m.para === '/'}
              title={recolhida ? m.rotulo : undefined}
              aria-label={m.rotulo}
              className={({ isActive }) => `item-menu${isActive ? ' ativo' : ''}`}
            >
              <Icone nome={m.icone} />
              <span className="rotulo-menu">{m.rotulo}</span>
            </NavLink>
          ))}
        </nav>
        <div className="lateral-rodape">
          <button className="botao-lateral botao-recolher" onClick={() => setRecolhida((r) => !r)} aria-expanded={!recolhida} aria-label={recolhida ? 'Abrir menu' : 'Recolher menu'} title={recolhida ? 'Abrir menu' : undefined}>
            <Icone nome="recolher" />
            <span className="rotulo-menu">Recolher menu</span>
          </button>
          <button className="botao-lateral" onClick={sair} aria-label="Sair" title={recolhida ? 'Sair' : undefined}>
            <Icone nome="sair" />
            <span className="rotulo-menu">Sair</span>
          </button>
          <div className="marca">
            <span className="marca-logo"><Icone nome="uptime" tamanho={16} /></span>
            <span>Testa Aí<small>Backoffice do Squad QA</small></span>
          </div>
        </div>
      </aside>
      <main className="principal">
        <Outlet />
      </main>
    </div>
  );
}

export function Topo({ titulo, descricao, children }: { titulo: string; descricao?: string; children?: React.ReactNode }) {
  return (
    <header className="topo">
      <div>
        <h1>{titulo}</h1>
        {descricao && <p>{descricao}</p>}
      </div>
      {children && <div className="acoes">{children}</div>}
    </header>
  );
}
