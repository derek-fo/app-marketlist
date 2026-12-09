/**
 * Chave de acesso da NFC-e (44 posições) e conteúdo do QR Code.
 *
 * Layout: cUF(2) AAMM(4) CNPJ(14) mod(2) série(3) nNF(9) tpEmis(1) cNF(8) cDV(1).
 * Desde a NT 2025.001 o CNPJ pode ser alfanumérico (posições 7–18).
 *
 * Regras:
 * - Dígito verificador por módulo 11 (pesos 2..9 da direita para a esquerda;
 *   valor de cada caractere = código ASCII − 48, o que cobre letras do CNPJ novo).
 * - Só notas do RS (cUF 43) — a base é de Pelotas.
 * - Só modelo 65 (NFC-e, cupom de consumidor). Modelo 55 é NF-e.
 * - QR Code de ambiente de homologação (tpAmb 2) é nota de teste: recusado.
 */

export const UF_RS = '43';
export const MODEL_NFCE = '65';
const KEY_RE = /^[0-9]{6}[A-Z0-9]{12}[0-9]{26}$/;

export class NfceError extends Error {
  constructor(
    message: string,
    /** Falhas de validação contam contra a confiabilidade; falhas de rede não. */
    public readonly kind: 'invalid' | 'network' | 'duplicate' | 'rejected' = 'invalid'
  ) {
    super(message);
  }
}

export interface ChaveInfo {
  chave: string;
  uf: string;
  year: number;
  month: number;
  cnpj: string;
  model: string;
  serie: string;
  numero: string;
}

export interface QrInfo {
  chave: string;
  /** Valor do parâmetro p= a enviar para a SEFAZ (sempre presente). */
  p: string;
}

export function checkDigit(first43: string): number {
  let sum = 0;
  let weight = 2;
  for (let i = first43.length - 1; i >= 0; i--) {
    sum += (first43.charCodeAt(i) - 48) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const r = sum % 11;
  return r < 2 ? 0 : 11 - r;
}

export function isValidChave(chave: string): boolean {
  return KEY_RE.test(chave) && checkDigit(chave.slice(0, 43)) === Number(chave[43]);
}

export function parseChave(raw: string): ChaveInfo {
  const chave = raw.replace(/\s+/g, '').toUpperCase();
  if (!KEY_RE.test(chave)) throw new NfceError('Chave de acesso inválida: precisa ter 44 caracteres.');
  if (!isValidChave(chave)) throw new NfceError('Chave de acesso com dígito verificador inválido. Confira os números.');
  const info: ChaveInfo = {
    chave,
    uf: chave.slice(0, 2),
    year: 2000 + Number(chave.slice(2, 4)),
    month: Number(chave.slice(4, 6)),
    cnpj: chave.slice(6, 20),
    model: chave.slice(20, 22),
    serie: chave.slice(22, 25),
    numero: chave.slice(25, 34),
  };
  if (info.uf !== UF_RS) throw new NfceError('Esta nota não é do Rio Grande do Sul. A base cobre só mercados de Pelotas.');
  if (info.model !== MODEL_NFCE) {
    throw new NfceError(
      info.model === '55' ? 'Esta é uma NF-e (modelo 55), não um cupom NFC-e.' : 'Documento não é uma NFC-e (modelo 65).'
    );
  }
  return info;
}

/**
 * Aceita: URL do QR Code (v2 ou v3, qualquer domínio da SEFAZ), o valor de p=
 * ou só a chave digitada/colada (com ou sem espaços).
 */
export function parseQrContent(content: string): QrInfo {
  const text = content.trim();
  if (!text) throw new NfceError('Nada lido. Aponte para o QR Code do cupom ou digite a chave.');

  if (/chNFe=/i.test(text)) {
    throw new NfceError('QR Code de versão antiga (v1), que a SEFAZ não consulta mais. Digite a chave de acesso.');
  }

  let p: string | undefined;
  const match = text.match(/[?&]p=([^&#\s]+)/i);
  if (match) {
    p = decodeURIComponent(match[1]);
  } else if (/^[0-9A-Z]{44}\|/i.test(text)) {
    p = text;
  }

  if (p) {
    const parts = p.split('|');
    const chave = parseChave(parts[0]).chave;
    const version = parts[1];
    const tpAmb = parts[2];
    if (tpAmb === '2') throw new NfceError('QR Code de homologação (nota de teste). Não alimenta a base.', 'rejected');
    // v2 online leva hash; v3 online é só chave|3|1. Mantém o p original quando bem formado.
    if (version === '2' || version === '3') return { chave, p: [chave, ...parts.slice(1)].join('|') };
    return { chave, p: `${chave}|3|1` };
  }

  const digits = text.replace(/[\s.\-/]/g, '');
  const chave = parseChave(digits).chave;
  // Só a chave: consulta v3 online (a SEFAZ aceita sem hash).
  return { chave, p: `${chave}|3|1` };
}

export function formatChave(chave: string): string {
  return chave.replace(/(.{4})/g, '$1 ').trim();
}

export function formatCnpj(digits: string): string {
  const d = digits.replace(/[^0-9A-Z]/gi, '');
  if (d.length !== 14) return digits;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}
