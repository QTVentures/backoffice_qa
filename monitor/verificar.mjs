// Checagem de uptime rodada pelo GitHub Actions (.github/workflows/uptime.yml).
// Lê monitor/apps.json, faz um GET em cada app, atualiza o arquivo de histórico e avisa quedas.
//   node monitor/verificar.mjs <caminho/uptime.json>
// Sem dependências: Node 20+.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RETENCAO_CHECAGENS_S = 7 * 86400; // pontos individuais (gráfico de latência)
const RETENCAO_DIAS = 90; // agregados por dia (barras e uptime 30d)
const FALHAS_PARA_ABRIR = 2; // uma falha isolada não acorda ninguém
const TIMEOUT_MS = 15000;

const arquivo = process.argv[2];
if (!arquivo) {
  console.error('Uso: node monitor/verificar.mjs <uptime.json>');
  process.exit(2);
}

const { apps } = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'apps.json'), 'utf8'));
const dados = existsSync(arquivo)
  ? JSON.parse(readFileSync(arquivo, 'utf8'))
  : { atualizadoEm: null, apps: [], checagens: {}, dias: {}, incidentes: [] };

async function checar(app) {
  const inicio = performance.now();
  try {
    const resposta = await fetch(app.url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': 'TestaAi-Uptime/1.0 (+GitHub Actions)' },
    });
    const corpo = app.textoEsperado ? await resposta.text() : (await resposta.arrayBuffer(), '');
    const ms = Math.round(performance.now() - inicio);
    if (resposta.status >= 400) return { ok: false, ms: null, erro: `HTTP ${resposta.status}` };
    if (app.textoEsperado && !corpo.includes(app.textoEsperado)) return { ok: false, ms, erro: 'Página respondeu sem o texto esperado' };
    return { ok: true, ms, erro: null };
  } catch (e) {
    const motivo = e?.name === 'TimeoutError' ? `Sem resposta em ${TIMEOUT_MS / 1000}s` : `Sem resposta: ${e?.cause?.code ?? e?.message ?? e}`;
    return { ok: false, ms: null, erro: motivo };
  }
}

async function alertar(titulo, texto) {
  console.log(`ALERTA: ${titulo} — ${texto}`);
  const url = process.env.ALERTA_WEBHOOK_URL;
  if (!url) return;
  const mensagem = `*${titulo}*\n${texto}`;
  const corpo = process.env.ALERTA_WEBHOOK_TIPO === 'discord' ? { content: mensagem } : { text: mensagem };
  try {
    await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(10000) });
  } catch (e) {
    console.error('Falha ao enviar alerta:', e?.message ?? e);
  }
}

const agora = Math.floor(Date.now() / 1000);
const hoje = new Date().toISOString().slice(0, 10);
const resultados = await Promise.all(apps.map(checar));

for (const [i, app] of apps.entries()) {
  const r = resultados[i];
  const lista = (dados.checagens[app.id] ??= []);
  lista.push([agora, r.ms, r.ok ? 1 : 0]);
  dados.checagens[app.id] = lista.filter((c) => c[0] >= agora - RETENCAO_CHECAGENS_S);

  const dias = (dados.dias[app.id] ??= {});
  const [oks, total] = dias[hoje] ?? [0, 0];
  dias[hoje] = [oks + (r.ok ? 1 : 0), total + 1];

  const aberto = dados.incidentes.find((x) => x.appId === app.id && !x.fim);
  if (r.ok && aberto) {
    aberto.fim = new Date().toISOString();
    const min = Math.round((Date.parse(aberto.fim) - Date.parse(aberto.inicio)) / 60000);
    await alertar(`${app.nome} voltou`, `${app.url} respondeu de novo depois de ~${min} min fora.`);
  } else if (!r.ok && !aberto) {
    const ultimas = dados.checagens[app.id].slice(-FALHAS_PARA_ABRIR);
    if (ultimas.length === FALHAS_PARA_ABRIR && ultimas.every((c) => c[2] === 0)) {
      const id = Math.max(0, ...dados.incidentes.map((x) => x.id)) + 1;
      dados.incidentes.push({ id, appId: app.id, inicio: new Date().toISOString(), fim: null, motivo: r.erro });
      await alertar(`${app.nome} fora do ar`, `${app.url}: ${r.erro}`);
    }
  }
  console.log(`${app.nome.padEnd(22)} ${r.ok ? 'ok    ' : 'FALHOU'} ${r.ok ? `${r.ms}ms` : r.erro}`);
}

// Limpa dias antigos, incidentes fechados há mais de 90 dias e apps que saíram da lista.
const limiteDia = new Date(Date.now() - RETENCAO_DIAS * 86400_000).toISOString().slice(0, 10);
for (const id of Object.keys(dados.dias)) {
  for (const dia of Object.keys(dados.dias[id])) if (dia < limiteDia) delete dados.dias[id][dia];
}
dados.incidentes = dados.incidentes.filter((x) => !x.fim || x.fim.slice(0, 10) >= limiteDia);
dados.apps = apps.map(({ id, nome, url, limiteLentoMs = 3000 }) => ({ id, nome, url, limiteLentoMs }));
dados.atualizadoEm = new Date().toISOString();

writeFileSync(arquivo, JSON.stringify(dados));
