import type { ResumoTestes as Resumo } from '../api/tipos';
import { Icone } from './Icone';

export function ResumoTestes({ resumo }: { resumo: Resumo | null }) {
  if (!resumo) return <span className="fraco">—</span>;
  return (
    <span className="resumo-testes">
      <span style={{ color: 'var(--ok)' }} title="Passaram"><Icone nome="ok" />{resumo.passou}</span>
      <span style={{ color: resumo.falhou ? 'var(--erro)' : 'var(--texto-3)' }} title="Falharam"><Icone nome="erro" />{resumo.falhou}</span>
      {resumo.instavel > 0 && <span style={{ color: 'var(--alerta)' }} title="Instáveis (passaram no retry)"><Icone nome="instavel" />{resumo.instavel}</span>}
      {resumo.pulado > 0 && <span className="fraco" title="Pulados"><Icone nome="pular" />{resumo.pulado}</span>}
    </span>
  );
}
