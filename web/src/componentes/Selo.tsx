import type { StatusApp, StatusExecucao } from '../api/tipos';
import { Icone, type NomeIcone } from './Icone';

type Tom = 'ok' | 'alerta' | 'erro' | 'info' | 'neutro';

function Selo({ tom, icone, texto, pulsando }: { tom: Tom; icone?: NomeIcone; texto: string; pulsando?: boolean }) {
  return (
    <span className={`selo ${tom}`}>
      {pulsando ? <span className="pulso" aria-hidden="true" /> : icone && <Icone nome={icone} />}
      {texto}
    </span>
  );
}

const APP: Record<StatusApp, [Tom, NomeIcone, string]> = {
  no_ar: ['ok', 'ok', 'No ar'],
  lento: ['alerta', 'alerta', 'Lento'],
  fora: ['erro', 'erro', 'Fora do ar'],
  sem_dados: ['neutro', 'menos', 'Sem dados'],
};

export function SeloApp({ status }: { status: StatusApp }) {
  const [tom, icone, texto] = APP[status];
  return <Selo tom={tom} icone={icone} texto={texto} pulsando={status === 'no_ar'} />;
}

const EXECUCAO: Record<StatusExecucao, [Tom, NomeIcone, string]> = {
  na_fila: ['neutro', 'relogio', 'Na fila'],
  rodando: ['info', 'execucoes', 'Rodando'],
  passou: ['ok', 'ok', 'Passou'],
  falhou: ['erro', 'erro', 'Falhou'],
  cancelado: ['neutro', 'menos', 'Cancelado'],
};

export function SeloExecucao({ status }: { status: StatusExecucao }) {
  const [tom, icone, texto] = EXECUCAO[status];
  return <Selo tom={tom} icone={icone} texto={texto} pulsando={status === 'rodando'} />;
}
