import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useSessao } from '../api/Sessao';
import { Icone } from '../componentes/Icone';

// Rede decorativa do lado esquerdo, no espírito do mapa de nós da referência.
const NOS = [
  [120, 140, 5], [260, 90, 9], [380, 180, 14], [210, 260, 7], [470, 110, 6], [520, 290, 11],
  [330, 360, 8], [140, 380, 6], [440, 430, 5], [590, 200, 7], [250, 470, 9], [560, 420, 6],
] as const;
const LIGACOES = [[0, 1], [1, 2], [2, 3], [1, 4], [2, 5], [3, 6], [6, 7], [6, 8], [5, 9], [4, 9], [6, 10], [8, 11], [5, 11], [2, 6], [3, 0]];

function Rede() {
  return (
    <svg className="login-rede" viewBox="0 0 700 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {LIGACOES.map(([a, b], i) => (
        <line key={i} x1={NOS[a][0]} y1={NOS[a][1]} x2={NOS[b][0]} y2={NOS[b][1]} stroke="#9a9ba6" strokeOpacity="0.18" />
      ))}
      {NOS.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={i % 3 === 0 ? '#3fcfa8' : i % 3 === 1 ? '#6f6bd8' : '#5b8fc4'} fillOpacity={0.55} stroke="#050608" strokeWidth={2} />
      ))}
    </svg>
  );
}

export function Login() {
  const { usuario, entrar } = useSessao();
  const navegar = useNavigate();
  const local = useLocation();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/" replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await entrar(email.trim(), senha);
      navegar((local.state as { de?: string } | null)?.de ?? '/', { replace: true });
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <section className="login-arte">
        <Rede />
        <div className="marca" style={{ position: 'relative' }}>
          <span className="marca-logo"><Icone nome="uptime" tamanho={16} /></span>
          <span>Backoffice QA<small>Squad QA</small></span>
        </div>
        <div style={{ position: 'relative' }}>
          <h2>Uptime das aplicações e testes E2E num lugar só.</h2>
          <p>Acompanhe quem está no ar, dispare o regressivo e abra o relatório do Playwright sem sair da tela.</p>
        </div>
      </section>
      <section className="login-form">
        <form onSubmit={enviar} noValidate>
          <h1>Entrar</h1>
          <p className="sub">Acesso restrito ao Squad QA.</p>
          {erro && <div className="aviso erro" role="alert">{erro}</div>}
          <div className="campo">
            <label htmlFor="email">E-mail</label>
            <input id="email" className="entrada" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="senha">Senha</label>
            <input id="senha" className="entrada" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
          <button className="botao primario largo" disabled={enviando || !email || !senha}>
            <Icone nome="cadeado" />
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </section>
    </div>
  );
}
