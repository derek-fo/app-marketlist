import { normalizeText, productsOfGeneric, type PackUnit, type Product } from '../catalog';
import type { PriceIndex, PriceObservation } from '../prices';
import { allStores, findStoreByCnpj, type Store } from '../stores';
import { sizeInRefUnit, unitPrice } from '../units';
import { NfceError } from './chave';
import { learnedProduct, type ItemMatch } from './match';
import type { ParsedNfce, ParsedNfceItem } from './parse';
import { sectorPosition } from '../geo';
import type { PelotasSectorId } from '@/theme/tokens';

/**
 * Notas lidas e a passagem "nota → preços".
 *
 * Regras de aceite:
 * - Mercado precisa ser de Pelotas (cidade do endereço do emitente).
 * - Nota repetida (mesma chave) é recusada.
 * - Nota emitida há mais de MAX_RECEIPT_AGE_DAYS não alimenta a base.
 * - CPF/nome do consumidor nunca são guardados (o parser nem lê).
 *
 * Regras de preço:
 * - Cada item reconhecido vira uma observação: preço = Vl. Unit. da nota
 *   (preço de gôndola da embalagem; item a peso → R$/kg), data = emissão.
 * - O desconto geral da nota não é rateado nos itens (preço de prateleira).
 * - Itens ignorados não viram preço.
 *
 * Economia da nota = Σ max(0, mediana da cidade em R$/kg·L·un do item genérico
 * × quantidade comprada − valor pago), só nos itens reconhecidos. A mediana usa
 * todas as marcas/embalagens do genérico em todos os mercados (antes desta nota).
 */

function median(values: number[]): number | undefined {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Mediana da cidade em R$ por unidade de referência para um item genérico. */
export function genericMedianUnitPrice(genericKey: string, index: PriceIndex): number | undefined {
  const values: number[] = [];
  for (const product of productsOfGeneric(genericKey)) {
    for (const store of allStores()) {
      const q = index.quote(product.id, store.id);
      if (q) values.push(unitPrice(product, q.price));
    }
  }
  return median(values);
}

export const MAX_RECEIPT_AGE_DAYS = 30;
export const CITY = 'PELOTAS';

export interface ReceiptLine {
  index: number;
  description: string;
  code: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  productId?: string;
  genericKey?: string;
  status: 'matched' | 'ignored';
}

export interface Receipt {
  chave: string;
  storeId: string;
  storeName: string;
  issuedAt: string;
  scannedAt: string;
  total: number;
  discount: number;
  lines: ReceiptLine[];
  savings: number;
}

/** Decisão do usuário (ou automática) para cada item na revisão. */
export interface LineDecision {
  item: ParsedNfceItem;
  match: ItemMatch;
  genericKey?: string;
  size?: number;
  packUnit?: PackUnit;
  ignored: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function validateParsed(parsed: ParsedNfce, chave: string, existing: Receipt[], now = new Date()) {
  if (parsed.chave && parsed.chave !== chave) {
    throw new NfceError('A página da SEFAZ devolveu outra nota. Tente ler de novo.', 'network');
  }
  if (normalizeText(parsed.store.city).toUpperCase() !== CITY) {
    throw new NfceError(
      `Mercado fora de Pelotas (${parsed.store.city || 'cidade não informada'}). A base cobre só mercados de Pelotas.`,
      'rejected'
    );
  }
  const dup = existing.find((r) => r.chave === chave);
  if (dup) {
    throw new NfceError(`Esta nota já foi lida em ${new Date(dup.scannedAt).toLocaleDateString('pt-BR')}.`, 'duplicate');
  }
  if (parsed.issuedAt) {
    const age = (now.getTime() - new Date(parsed.issuedAt).getTime()) / DAY_MS;
    if (age > MAX_RECEIPT_AGE_DAYS) {
      throw new NfceError(`Nota emitida há ${Math.floor(age)} dias. Só aceitamos notas de até ${MAX_RECEIPT_AGE_DAYS} dias.`, 'rejected');
    }
  }
  if (parsed.items.length === 0) throw new NfceError('Nota sem itens.', 'rejected');
}

/** Mercado da nota: o da base (por CNPJ) ou um novo, posicionado no bairro escolhido. */
export function resolveStore(parsed: ParsedNfce, sector: PelotasSectorId): { store: Store; isNew: boolean } {
  const known = findStoreByCnpj(parsed.store.cnpj);
  if (known) return { store: known, isNew: false };
  const digits = parsed.store.cnpj;
  return {
    isNew: true,
    store: {
      id: `cnpj-${digits}`,
      cnpj: digits.length === 14 ? `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}` : digits,
      name: parsed.store.name,
      sector,
      address: parsed.store.address,
      position: sectorPosition(sector),
      learned: true,
    },
  };
}

export interface IngestResult {
  receipt: Receipt;
  observations: PriceObservation[];
  products: Product[];
  store?: Store;
}

export function buildIngest(
  chave: string,
  parsed: ParsedNfce,
  decisions: LineDecision[],
  store: Store,
  isNewStore: boolean,
  index: PriceIndex,
  now = new Date()
): IngestResult {
  const issuedAt = parsed.issuedAt ?? now.toISOString();
  const products: Product[] = [];
  const observations: PriceObservation[] = [];
  const lines: ReceiptLine[] = [];
  let savings = 0;

  for (const d of decisions) {
    const base = {
      index: d.item.index,
      description: d.item.description,
      code: d.item.code,
      quantity: d.item.quantity,
      unit: d.item.unit,
      unitPrice: d.item.unitPrice,
      total: d.item.total,
    };
    if (d.ignored || !d.genericKey || !d.size || !d.packUnit) {
      lines.push({ ...base, status: 'ignored' });
      continue;
    }
    // Produto já conhecido e mantido como está → reaproveita; senão aprende um novo.
    const reuse = d.match.productId && d.match.genericKey === d.genericKey;
    const product = reuse ? undefined : learnedProduct(d.item, store.cnpj, d.genericKey, d.size, d.packUnit);
    const productId = product ? product.id : d.match.productId!;
    if (product) products.push(product);

    observations.push({
      id: `nfce-${chave}-${d.item.index}`,
      productId,
      storeId: store.id,
      price: d.item.unitPrice,
      observedAt: issuedAt,
      source: 'nfce',
    });

    const cityUnit = genericMedianUnitPrice(d.genericKey, index);
    if (cityUnit !== undefined) {
      const boughtInRef = d.item.quantity * sizeInRefUnit(d.size, d.packUnit);
      savings += Math.max(0, cityUnit * boughtInRef - d.item.total);
    }
    lines.push({ ...base, productId, genericKey: d.genericKey, status: 'matched' });
  }

  return {
    receipt: {
      chave,
      storeId: store.id,
      storeName: store.name,
      issuedAt,
      scannedAt: now.toISOString(),
      total: parsed.total,
      discount: parsed.discount,
      lines,
      savings: Math.round(savings * 100) / 100,
    },
    observations,
    products,
    store: isNewStore ? store : undefined,
  };
}

/** Estatísticas do perfil a partir das notas. */
export function receiptStats(receipts: Receipt[], attempts: { accepted: number; rejected: number }, now = new Date()) {
  const month = now.getMonth();
  const year = now.getFullYear();
  const monthlySavings = receipts
    .filter((r) => {
      const d = new Date(r.issuedAt);
      return d.getMonth() === month && d.getFullYear() === year;
    })
    .reduce((s, r) => s + r.savings, 0);
  const totalAttempts = attempts.accepted + attempts.rejected;
  return {
    scannedReceipts: receipts.length,
    monthlySavings: Math.round(monthlySavings * 100) / 100,
    /** % de leituras aceitas (notas inválidas/fora da regra derrubam). Sem leituras: 100. */
    trustScore: totalAttempts ? Math.round((attempts.accepted / totalAttempts) * 100) : 100,
  };
}
