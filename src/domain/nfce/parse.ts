import { NfceError } from './chave';

/**
 * Leitura da página pública de consulta da NFC-e (portal SVRS, usado pelo RS).
 * Parser por expressões regulares (sem DOM) para rodar igual no app nativo,
 * no navegador e na rota de API.
 *
 * LGPD: o bloco "Consumidor" (CPF/nome) NUNCA é lido para o resultado.
 */

export interface ParsedNfceItem {
  index: number;
  description: string;
  code: string;
  quantity: number;
  /** Unidade comercial da nota (UN, KG, L, PCT...). */
  unit: string;
  unitPrice: number;
  total: number;
}

export interface ParsedNfce {
  chave?: string;
  store: { name: string; cnpj: string; address: string; city: string; uf: string };
  issuedAt?: string;
  numero?: string;
  serie?: string;
  items: ParsedNfceItem[];
  total: number;
  discount: number;
}

const ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#39': "'",
};

export function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&([a-z#0-9]+);/gi, (all, name) => ENTITIES[name.toLowerCase()] ?? all);
}

const stripTags = (html: string) => decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/[\s\u00a0]+/g, ' ').trim();

/** "1.234,56" → 1234.56 ; "3,027" → 3.027 */
export function parseBRNumber(text: string): number {
  const clean = text.replace(/[^\d.,-]/g, '');
  if (!clean) return NaN;
  return Number(clean.replace(/\./g, '').replace(',', '.'));
}

function firstMatch(html: string, re: RegExp): string | undefined {
  const m = html.match(re);
  return m ? m[1] : undefined;
}

export function parseNfceHtml(html: string): ParsedNfce {
  const errorBlock = firstMatch(html, /class="[^"]*alert-danger[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
  if (errorBlock && !/id="tabResult"/.test(html)) {
    throw new NfceError(`SEFAZ: ${stripTags(errorBlock)}`, 'rejected');
  }
  if (!/id="tabResult"/.test(html)) {
    throw new NfceError('A SEFAZ não devolveu os itens da nota. Tente de novo em instantes.', 'network');
  }

  // Emitente
  const name = stripTags(firstMatch(html, /class="txtTopo"[^>]*>([\s\S]*?)<\/div>/i) ?? '');
  const textDivs = [...html.matchAll(/<div class="text"[^>]*>([\s\S]*?)<\/div>/gi)].map((m) => stripTags(m[1]));
  const cnpjDiv = textDivs.find((t) => /CNPJ/i.test(t)) ?? '';
  const cnpj = (cnpjDiv.match(/([0-9A-Z]{2}\.?[0-9A-Z]{3}\.?[0-9A-Z]{3}\/?[0-9A-Z]{4}-?\d{2})/i)?.[1] ?? '').replace(/[^0-9A-Z]/gi, '');
  const addressDiv = textDivs.find((t) => !/CNPJ/i.test(t)) ?? '';
  const parts = addressDiv
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const uf = parts.length >= 1 ? parts[parts.length - 1] : '';
  const city = parts.length >= 2 ? parts[parts.length - 2] : '';

  // Itens
  const table = firstMatch(html, /id="tabResult"[^>]*>([\s\S]*?)<\/table>/i) ?? '';
  const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => decodeEntities(m[1]));
  const items: ParsedNfceItem[] = [];
  rows.forEach((row, i) => {
    const description = stripTags(firstMatch(row, /<span class="txtTit2?">([\s\S]*?)<\/span>/i) ?? '');
    if (!description) return;
    const code = firstMatch(row, /class="RCod"[^>]*>[\s\S]*?C[óo]digo:\s*([^\s)]+)/i) ?? '';
    const qty = parseBRNumber(firstMatch(row, /class="Rqtd"[^>]*>[\s\S]*?<\/strong>\s*([\d.,]+)/i) ?? '');
    const unit = (firstMatch(row, /class="RUN"[^>]*>[\s\S]*?<\/strong>\s*([^<]+)</i) ?? 'UN').trim().toUpperCase();
    const unitPrice = parseBRNumber(firstMatch(row, /class="RvlUnit"[^>]*>[\s\S]*?<\/strong>[\s\u00a0]*([\d.,]+)/i) ?? '');
    const total = parseBRNumber(firstMatch(row, /class="valor"[^>]*>\s*([\d.,]+)/i) ?? '');
    if (!Number.isFinite(qty) || !Number.isFinite(unitPrice)) return;
    items.push({
      index: i + 1,
      description,
      code,
      quantity: qty,
      unit,
      unitPrice,
      total: Number.isFinite(total) ? total : Math.round(qty * unitPrice * 100) / 100,
    });
  });

  // Totais (ids repetidos na página: busca pelo rótulo)
  const total = parseBRNumber(firstMatch(html, /Valor a pagar R\$:\s*<\/label>\s*<span[^>]*>([\d.,]+)/i) ?? '');
  const discount = parseBRNumber(firstMatch(html, /Descontos R\$:\s*<\/label>\s*<span[^>]*>([\d.,]+)/i) ?? '0');

  // Informações gerais (número, série, emissão — horário de Brasília)
  const infos = stripTags(firstMatch(html, /<h4>Informa[çc][õo]es gerais da Nota<\/h4>([\s\S]*?)<\/ul>/i) ?? '');
  const emission = infos.match(/Emiss[ãa]o:\s*(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})/i);
  const issuedAt = emission
    ? `${emission[3]}-${emission[2]}-${emission[1]}T${emission[4]}:${emission[5]}:${emission[6]}-03:00`
    : undefined;

  const chave = firstMatch(html, /class="chave"[^>]*>([\s\S]*?)<\/span>/i)?.replace(/\s+/g, '');

  return {
    chave,
    store: { name, cnpj, address: parts.slice(0, -2).join(', '), city, uf },
    issuedAt,
    numero: infos.match(/N[úu]mero:\s*(\d+)/i)?.[1],
    serie: infos.match(/S[ée]rie:\s*(\d+)/i)?.[1],
    items,
    total: Number.isFinite(total) ? total : items.reduce((s, it) => s + it.total, 0),
    discount: Number.isFinite(discount) ? discount : 0,
  };
}
