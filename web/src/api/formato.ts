const relativo = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });

export function haQuanto(iso: string | null): string {
  if (!iso) return '—';
  const s = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const abs = Math.abs(s);
  if (abs < 60) return relativo.format(s, 'second');
  if (abs < 3600) return relativo.format(Math.round(s / 60), 'minute');
  if (abs < 86400) return relativo.format(Math.round(s / 3600), 'hour');
  return relativo.format(Math.round(s / 86400), 'day');
}

export function dataHora(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export function duracao(segundos: number | null): string {
  if (segundos == null) return '—';
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  return m ? `${m}min ${String(s).padStart(2, '0')}s` : `${s}s`;
}

export function porcentagem(valor: number | null, casas = 2): string {
  return valor == null ? '—' : `${valor.toFixed(casas).replace('.', ',')}%`;
}
