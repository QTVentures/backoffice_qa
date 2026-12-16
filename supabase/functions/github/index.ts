// Edge Function "github": fala com o GitHub no nome de quem está logado e aprovado.
// O token do GitHub fica no segredo GITHUB_TOKEN do Supabase e nunca chega ao navegador.
// Ações: branches, execucoes, disparar. O disparo só aceita produto, tags e casos que existem na
// lista pública de casos, porque o e2e.yml usa o filtro como regex do Playwright.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
// trim: um espaço ou quebra de linha colado junto com o token invalida o cabeçalho.
const GITHUB_TOKEN = (Deno.env.get('GITHUB_TOKEN') ?? '').trim();
// Token do GitHub só tem caracteres ASCII visíveis. Qualquer outro (aspas curvas, reticências, acento,
// texto de exemplo colado junto) faz o fetch falhar com "not a valid ByteString".
const TOKEN_VALIDO = /^[\x21-\x7e]+$/.test(GITHUB_TOKEN);
const REPO_TESTES = Deno.env.get('REPO_TESTES') ?? 'QTVentures/automation_qa';
const REPO_DADOS = Deno.env.get('REPO_DADOS') ?? 'QTVentures/backoffice_qa';
const WORKFLOW = Deno.env.get('WORKFLOW') ?? 'e2e.yml';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const erro = (status: number, msg: string) => responder({ erro: msg }, status);

const gh = (caminho: string, init: RequestInit = {}, aceitar = 'application/vnd.github+json') =>
  fetch(`https://api.github.com${caminho}`, {
    ...init,
    headers: { Accept: aceitar, Authorization: `Bearer ${GITHUB_TOKEN}`, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'testa-ai' },
  });

async function usuarioAprovado(req: Request): Promise<boolean> {
  const auth = req.headers.get('Authorization') ?? '';
  const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SERVICE, Authorization: auth } });
  if (!u.ok) return false;
  const { id } = await u.json();
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) return false;
  const p = await fetch(`${SUPABASE_URL}/rest/v1/perfis?id=eq.${id}&select=aprovado`, {
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` },
  });
  const linhas = (await p.json()) as { aprovado: boolean }[];
  return linhas[0]?.aprovado === true;
}

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface Caso { produto: string; tituloCompleto: string; tags: string[] }
interface Catalogo { produtos: { id: string; tag: string }[]; casos: Caso[] }

async function nomesDeBranches(): Promise<string[]> {
  const r = await gh(`/repos/${REPO_TESTES}/branches?per_page=100`);
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status} ao listar branches.`);
  return ((await r.json()) as { name: string }[]).map((b) => b.name);
}

async function disparar(p: Record<string, unknown>): Promise<Response> {
  const r = await gh(`/repos/${REPO_DADOS}/contents/casos.json?ref=dados-casos`, {}, 'application/vnd.github.raw+json');
  if (!r.ok) return erro(502, 'A lista de casos ainda não foi gerada.');
  const catalogo = (await r.json()) as Catalogo;

  const produto = catalogo.produtos.find((x) => x.id === p.produto);
  if (!produto) return erro(422, 'Produto inválido.');
  const branch = String(p.branch ?? '');
  if (!(await nomesDeBranches()).includes(branch)) return erro(422, 'Branch inválido.');

  let grep: string;
  if (p.caso != null) {
    const caso = catalogo.casos.find((c) => c.produto === produto.id && c.tituloCompleto === p.caso);
    if (!caso) return erro(422, 'Caso de teste não encontrado na lista.');
    grep = escapar(caso.tituloCompleto);
  } else {
    const tags = Array.isArray(p.tags) ? (p.tags as unknown[]).map(String) : [];
    const validas = new Set(catalogo.casos.filter((c) => c.produto === produto.id).flatMap((c) => c.tags));
    if (tags.length > 5 || !tags.every((t) => validas.has(t))) return erro(422, 'Tag inválida.');
    grep = tags.length ? [produto.tag, ...tags.map((t) => `@${t}`)].map((t) => `(?=.*${t})`).join('') : produto.tag;
  }

  const d = await gh(`/repos/${REPO_TESTES}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST',
    body: JSON.stringify({ ref: branch, inputs: { grep } }),
  });
  if (!d.ok) return erro(502, `O GitHub recusou o disparo (${d.status}).`);
  return responder({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return erro(405, 'Método não permitido.');
  if (!TOKEN_VALIDO) {
    return erro(500, 'O segredo GITHUB_TOKEN do Supabase está vazio ou tem caracteres que não fazem parte de um token. Cadastre o token de novo, só com o valor.');
  }
  if (!(await usuarioAprovado(req))) return erro(403, 'Conta sem acesso. Peça a aprovação a um administrador.');

  const pedido = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    switch (pedido.acao) {
      case 'branches':
        return responder({ branches: await nomesDeBranches() });
      case 'execucoes': {
        const r = await gh(`/repos/${REPO_TESTES}/actions/workflows/${WORKFLOW}/runs?per_page=40`);
        if (!r.ok) return erro(502, `O GitHub respondeu ${r.status}.`);
        return responder(await r.json());
      }
      case 'disparar':
        return await disparar(pedido);
      default:
        return erro(400, 'Ação desconhecida.');
    }
  } catch (e) {
    return erro(502, e instanceof Error ? e.message : 'Falha ao falar com o GitHub.');
  }
});
