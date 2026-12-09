import { P_PARAM_RE, svrsUrl } from '@/features/nfce/sefaz';

/**
 * Intermediário para a versão WEB: o navegador não pode buscar a página da
 * SEFAZ direto (sem CORS). O app nativo não usa esta rota.
 * GET /api/nfce?p=<chave>|3|1  →  HTML da consulta pública.
 */

const cache = new Map<string, { html: string; at: number }>();
const CACHE_MS = 10 * 60 * 1000;

export async function GET(request: Request) {
  const p = new URL(request.url).searchParams.get('p') ?? '';
  if (!P_PARAM_RE.test(p)) {
    return Response.json({ error: 'Parâmetro p inválido.' }, { status: 400 });
  }

  const hit = cache.get(p);
  if (hit && Date.now() - hit.at < CACHE_MS) {
    return new Response(hit.html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  }

  try {
    const res = await fetch(svrsUrl(p), {
      headers: { 'user-agent': 'Radar053/0.1 (consulta NFC-e)' },
      signal: AbortSignal.timeout(15000),
    });
    const html = await res.text();
    if (!res.ok) {
      return Response.json({ error: `SEFAZ respondeu ${res.status}.` }, { status: 502 });
    }
    cache.set(p, { html, at: Date.now() });
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  } catch {
    return Response.json({ error: 'Não foi possível falar com a SEFAZ-RS.' }, { status: 504 });
  }
}
