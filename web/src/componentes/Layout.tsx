import { NavLink, Outlet } from 'react-router-dom';
import { useSessao } from '../api/Sessao';
import { Icone, type NomeIcone } from './Icone';

const MENU: { para: string; rotulo: string; icone: NomeIcone }[] = [
  { para: '/', rotulo: 'Visão geral', icone: 'painel' },
  { para: '/uptime', rotulo: 'Uptime', icone: 'uptime' },
  { para: '/execucoes', rotulo: 'Execuções', icone: 'execucoes' },
];

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
}

export function Layout() {
  const { usuario, sair } = useSessao();
  return (
    <div className="casca">
      <aside className="lateral">
        <div className="marca">
          <span className="marca-logo"><Icone nome="uptime" tamanho={16} /></span>
          <span>Testa Aí<small>Backoffice do Squad QA</small></span>
        </div>
        <div className="secao-menu">Monitoramento</div>
        {MENU.map((m) => (
          <NavLink key={m.para} to={m.para} end={m.para === '/'} className={({ isActive }) => `item-menu${isActive ? ' ativo' : ''}`}>
            <Icone nome={m.icone} />
            {m.rotulo}
          </NavLink>
        ))}
        {usuario && (
          <div className="lateral-rodape">
            <span className="avatar">{iniciais(usuario.nome)}</span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="nome">{usuario.nome}</div>
              <div className="papel">{usuario.papel === 'admin' ? 'Administrador' : 'QA'}</div>
            </div>
            <button className="botao fantasma" style={{ height: 30, padding: '0 8px' }} onClick={sair} title="Sair" aria-label="Sair">
              <Icone nome="sair" />
            </button>
          </div>
        )}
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
