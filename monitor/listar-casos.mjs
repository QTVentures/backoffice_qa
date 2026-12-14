// Monta o catálogo de casos de teste do automation_qa para a tela de Execuções.
//   node monitor/listar-casos.mjs <saida-do-playwright-list.json> <casos.json>
// A entrada vem de `npx playwright test --list --reporter=json` rodado no automation_qa.
// Sem dependências: Node 20+.
import { readFileSync, writeFileSync } from 'node:fs';

const [entrada, saida] = process.argv.slice(2);
if (!entrada || !saida) {
  console.error('Uso: node monitor/listar-casos.mjs <lista.json> <casos.json>');
  process.exit(2);
}

// Produto = prefixo do projeto do Playwright (brcpix, globaldex, globaldex-stage...).
// Mesmo catálogo de produtos de web/src/config/ambiente.ts.
const PRODUTOS = [
  { id: 'brcpix', nome: 'BrcPix', tag: '@brcpix' },
  { id: 'globaldex', nome: 'GlobalDex', tag: '@globaldex' },
  { id: 'verticos', nome: 'Verticos', tag: '@verticos' },
];

// "CT-S07 | título", "BOL-007: título", "PIX-001/002/003: título", "LOG-001 (stage): título".
const COM_ID = /^([A-Z][A-Z0-9]*-[A-Z0-9]+[^|:]{0,25}?)\s*[|:]\s*(.+)$/;

const lista = JSON.parse(readFileSync(entrada, 'utf8'));
const casos = [];

function andar(suite, grupos) {
  // Suites de arquivo têm o próprio caminho como título; só os describe entram no grupo.
  const proprios = suite.title && !suite.title.endsWith('.ts') ? [...grupos, suite.title] : grupos;
  for (const spec of suite.specs ?? []) {
    const projeto = spec.tests?.[0]?.projectName ?? '';
    const produto = PRODUTOS.find((p) => projeto === p.id || projeto.startsWith(`${p.id}-`));
    if (!produto || projeto.endsWith('-setup')) continue; // core e logins por perfil não são casos
    const m = COM_ID.exec(spec.title);
    casos.push({
      produto: produto.id,
      projeto,
      id: m ? m[1].trim() : null,
      titulo: m ? m[2].trim() : spec.title,
      // O título completo é o que o Playwright casa no --grep (o front escapa como regex).
      tituloCompleto: spec.title,
      grupo: proprios.join(' › '),
      tags: (spec.tags ?? []).filter((t) => /^[a-z0-9_-]+$/i.test(t)),
      arquivo: spec.file,
    });
  }
  for (const filha of suite.suites ?? []) andar(filha, proprios);
}
for (const suite of lista.suites ?? []) andar(suite, []);

const vistos = new Set();
const unicos = casos.filter((c) => !vistos.has(c.tituloCompleto) && vistos.add(c.tituloCompleto));
unicos.sort((a, b) => a.produto.localeCompare(b.produto) || a.arquivo.localeCompare(b.arquivo));

writeFileSync(saida, JSON.stringify({ geradoEm: new Date().toISOString(), produtos: PRODUTOS, casos: unicos }));
for (const p of PRODUTOS) console.log(`${p.nome}: ${unicos.filter((c) => c.produto === p.id).length} casos`);
if (!unicos.length) {
  console.error('Nenhum caso encontrado: confira a saída do playwright --list.');
  process.exit(1);
}
