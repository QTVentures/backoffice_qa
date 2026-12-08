import type { DiaUptime } from '../api/tipos';
import { porcentagem } from '../api/formato';
import { useDica } from './Dica';

// Abaixo de 99% no dia já é um dia ruim para quem depende do app; abaixo de 95% é incidente sério.
function tom(uptime: number | null) {
  if (uptime == null) return '';
  if (uptime >= 99.5) return 'ok';
  if (uptime >= 95) return 'alerta';
  return 'erro';
}

function legendaDia(dia: string) {
  return new Date(`${dia}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

export function BarrasUptime({ dias, nome }: { dias: DiaUptime[]; nome: string }) {
  const { mostrar, esconder, elemento } = useDica();
  return (
    <div>
      <div className="barras" role="img" aria-label={`Uptime diário de ${nome} nos últimos ${dias.length} dias`}>
        {dias.map((d) => (
          <div
            key={d.dia}
            className={`barra ${tom(d.uptime)}`}
            onMouseMove={(e) =>
              mostrar(e.clientX, e.clientY, (
                <>
                  <strong>{legendaDia(d.dia)}</strong>
                  {d.uptime == null ? 'Sem checagens' : `${porcentagem(d.uptime)} no ar`}
                </>
              ))
            }
            onMouseLeave={esconder}
          />
        ))}
      </div>
      {dias.length > 0 && (
        <div className="barras-legenda">
          <span>{legendaDia(dias[0].dia)}</span>
          <span>hoje</span>
        </div>
      )}
      {elemento}
    </div>
  );
}
