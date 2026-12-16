import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useSessao } from '../api/Sessao';
import { Icone, type NomeIcone } from '../componentes/Icone';
import { RedeAnimada } from '../componentes/RedeAnimada';
import { criarConta } from '../api/supabase';
import { GITHUB, MODO } from '../config/ambiente';

// Blocos coloridos na grade do topo (coluna, linha, cor, ícone), como na referência de login.
const BLOCOS: { col: number; lin: number; tom: string; icone: NomeIcone; atraso: number }[] = [
  { col: 2, lin: 0, tom: 'verde', icone: 'ok', atraso: 0 },
  { col: 5, lin: 2, tom: 'indigo', icone: 'relatorio', atraso: 1.2 },
  { col: 6, lin: 3, tom: 'azul', icone: 'execucoes', atraso: 2.1 },
  { col: 11, lin: 1, tom: 'indigo', icone: 'uptime', atraso: 0.6 },
  { col: 12, lin: 2, tom: 'verde', icone: 'instavel', atraso: 1.7 },
  { col: 15, lin: 0, tom: 'vermelho', icone: 'alerta', atraso: 2.6 },
];
const BRILHOS = [{ col: 8, lin: 0 }, { col: 9, lin: 2 }, { col: 14, lin: 1 }, { col: 3, lin: 3 }];

export function Login() {
  const { usuario, entrar } = useSessao();
  const navegar = useNavigate();
  const local = useLocation();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [token, setToken] = useState('');
  const [lembrar, setLembrar] = useState(true);
  const [verSenha, setVerSenha] = useState(false);
  const porToken = MODO === 'github';
  const [criando, setCriando] = useState(false); // só no modo Supabase
  const [nome, setNome] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/" replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    setEnviando(true);
    try {
      if (criando) {
        if (senha.length < 8) throw new Error('A senha precisa de pelo menos 8 caracteres.');
        await criarConta(nome.trim(), email.trim(), senha);
        setCriando(false);
        setSenha('');
        setAviso('Conta criada. Um administrador precisa aprovar o seu acesso. Depois disso, é só entrar com o mesmo e-mail e senha.');
        return;
      }
      await entrar(porToken ? { token, lembrar } : { email: email.trim(), senha });
      navegar((local.state as { de?: string } | null)?.de ?? '/', { replace: true });
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <div className="login-fundo" aria-hidden="true">
        <div className="login-grade">
          {BRILHOS.map((b, i) => (
            <span key={i} className="login-brilho" style={{ gridColumn: b.col + 1, gridRow: b.lin + 1 }} />
          ))}
          {BLOCOS.map((b, i) => (
            <span key={i} className={`login-bloco ${b.tom}`} style={{ gridColumn: b.col + 1, gridRow: b.lin + 1, animationDelay: `${b.atraso}s` }}>
              <Icone nome={b.icone} tamanho={22} />
            </span>
          ))}
        </div>
        <RedeAnimada />
      </div>

      <form className="login-cartao" onSubmit={enviar} noValidate>
        <div className="login-logo"><Icone nome="uptime" tamanho={20} /></div>
        <h1>Entrar no Testa Aí</h1>
        <p className="sub">Backoffice do Squad QA</p>
        {erro && <div className="aviso erro" role="alert">{erro}</div>}
        {aviso && <div className="aviso ok" role="status">{aviso}</div>}
        {porToken ? (
          <>
            <div className="campo">
              <label htmlFor="token">Token do GitHub</label>
              <div className="entrada-com-acao">
                <input id="token" className="entrada mono" type={verSenha ? 'text' : 'password'} autoComplete="off" spellCheck={false} placeholder="github_pat_…" required value={token} onChange={(e) => setToken(e.target.value)} />
                <button type="button" className="acao-entrada" onClick={() => setVerSenha((v) => !v)} aria-label={verSenha ? 'Esconder token' : 'Mostrar token'} aria-pressed={verSenha}>
                  <Icone nome={verSenha ? 'olhoFechado' : 'olho'} tamanho={17} />
                </button>
              </div>
            </div>
            <label className="caixa">
              <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} />
              Lembrar neste navegador
            </label>
          </>
        ) : (
          <>
          {criando && (
            <div className="campo">
              <label htmlFor="nome">Nome</label>
              <input id="nome" className="entrada" autoComplete="name" required value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
          )}
          <div className="campo">
            <label htmlFor="email">E-mail</label>
            <input id="email" className="entrada" type="email" autoComplete="username" placeholder="voce@empresa.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="senha">Senha</label>
            <div className="entrada-com-acao">
              <input id="senha" className="entrada" type={verSenha ? 'text' : 'password'} autoComplete={criando ? 'new-password' : 'current-password'} required value={senha} onChange={(e) => setSenha(e.target.value)} />
              <button type="button" className="acao-entrada" onClick={() => setVerSenha((v) => !v)} aria-label={verSenha ? 'Esconder senha' : 'Mostrar senha'} aria-pressed={verSenha}>
                <Icone nome={verSenha ? 'olhoFechado' : 'olho'} tamanho={17} />
              </button>
            </div>
          </div>
          </>
        )}
        <button className="botao primario largo" disabled={enviando || (porToken ? !token : !email || !senha || (criando && !nome.trim()))}>
          {criando ? (enviando ? 'Criando…' : 'Criar conta') : enviando ? 'Entrando…' : 'Entrar'}
        </button>
        <hr className="login-divisor" />
        {porToken ? (
          <details className="login-ajuda">
            <summary>Como gerar o token</summary>
            <ol>
              <li>Abra <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">GitHub → Fine-grained token</a>.</li>
              <li>Em <em>Resource owner</em>, escolha <strong>{GITHUB.repoTestes.split('/')[0]}</strong> e dê acesso só a <strong>{GITHUB.repoTestes.split('/')[1]}</strong> e <strong>{GITHUB.repoDados.split('/')[1]}</strong>.</li>
              <li>Permissões: <strong>Actions: Read and write</strong> e <strong>Contents: Read-only</strong>.</li>
              <li>Gere, copie e cole aqui. O token fica só neste navegador e é usado direto com o GitHub.</li>
            </ol>
          </details>
        ) : (
          MODO === 'supabase' ? (
            <p className="login-rodape">
              {criando ? 'Já tem conta?' : 'Primeiro acesso?'}{' '}
              <button type="button" className="link-botao" onClick={() => { setCriando((c) => !c); setErro(null); setAviso(null); }}>
                {criando ? 'Entrar' : 'Criar conta com e-mail da empresa'}
              </button>
            </p>
          ) : (
            <p className="login-rodape">Acesso só para o Squad QA. Sem conta ou esqueceu a senha? Fale com o administrador.</p>
          )
        )}
      </form>
    </div>
  );
}
