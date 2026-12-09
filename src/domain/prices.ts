import { GENERICS, PRODUCTS, getGeneric } from './catalog';
import { STORES } from './stores';
import { sizeInRefUnit } from './units';

/**
 * Preços observados.
 *
 * Regras:
 * - Cada observação = produto + loja + preço da embalagem + data + origem.
 * - VALE O PREÇO MAIS RECENTE do produto naquela loja que não esteja em quarentena.
 * - QUARENTENA (preço absurdo): observação abaixo de 40% ou acima de 250% da
 *   mediana do produto entre as lojas é ignorada — típico de erro de leitura
 *   ou de cadastro na nota.
 * - VALIDADE: preço mais velho que a janela das configurações (3/7/14 dias)
 *   continua sendo usado, mas aparece como "desatualizado" na cesta.
 */

export type PriceSource = 'demo' | 'nfce' | 'manual';

export interface PriceObservation {
  id: string;
  productId: string;
  storeId: string;
  price: number;
  observedAt: string;
  source: PriceSource;
}

export interface PriceQuote {
  productId: string;
  storeId: string;
  price: number;
  observedAt: string;
  ageDays: number;
  stale: boolean;
}

export const OUTLIER_LOW = 0.4;
export const OUTLIER_HIGH = 2.5;
const DAY_MS = 24 * 60 * 60 * 1000;

// ---------- Base de demonstração (determinística) ----------

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round2 = (v: number) => Math.round(v * 100) / 100;
/** Preço de gôndola termina em ,x9 / ,x5. */
const shelfPrice = (v: number) => Math.round(Math.max(0.49, Math.floor(v * 10) / 10 + 0.09) * 100) / 100;

/**
 * Gera ~1 a 3 observações por produto/loja nos últimos 20 dias, respeitando o
 * nível de preço e a cobertura de cada loja. Inclui um erro proposital de
 * leitura (preço absurdo) para exercitar a regra de quarentena.
 */
export function buildDemoObservations(now: Date = new Date()): PriceObservation[] {
  const rand = mulberry32(53053);
  const out: PriceObservation[] = [];
  // Ancorado no dia para a base não "mexer" a cada render.
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 10).getTime();
  const brandFactor = new Map<string, number>();
  for (const p of PRODUCTS) brandFactor.set(p.id, 0.9 + rand() * 0.25);

  for (const store of STORES) {
    for (const product of PRODUCTS) {
      if (!store.demo || rand() > store.demo.coverage) continue;
      const generic = getGeneric(product.genericKey)!;
      const size = sizeInRefUnit(product.size, product.unit);
      // Embalagem maior sai um pouco mais barata por unidade.
      const bulkDiscount = size >= 5 ? 0.93 : size >= 2 ? 0.97 : 1;
      const base = generic.basePrice * size * bulkDiscount * brandFactor.get(product.id)! * store.demo.priceFactor;

      const samples = 1 + Math.floor(rand() * 3);
      // Lojas de bairro são lidas com menos frequência → preços mais velhos.
      const maxAge = store.demo.coverage < 0.8 ? 20 : 12;
      for (let i = 0; i < samples; i++) {
        const ageDays = Math.floor(rand() * maxAge);
        const noise = 0.94 + rand() * 0.12;
        out.push({
          id: `obs-${store.id}-${product.id}-${i}`,
          productId: product.id,
          storeId: store.id,
          price: shelfPrice(round2(base * noise)),
          observedAt: new Date(today - ageDays * DAY_MS).toISOString(),
          source: 'demo',
        });
      }
    }
  }

  // Erro de leitura proposital: café a R$ 2,99 lido hoje — deve cair em quarentena.
  out.push({
    id: 'obs-outlier-cafe',
    productId: 'cafe-tropeiro-500',
    storeId: 'st-07',
    price: 2.99,
    observedAt: new Date(today).toISOString(),
    source: 'demo',
  });

  return out;
}

// ---------- Índice de preços ----------

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export interface PriceIndex {
  quote(productId: string, storeId: string): PriceQuote | undefined;
  /** Mediana dos preços válidos do produto entre as lojas. */
  medianPrice(productId: string): number | undefined;
  quarantined: PriceObservation[];
  /** Ids das observações em quarentena (preço absurdo). */
  isQuarantined(observationId: string): boolean;
  validCount: number;
}

export function buildPriceIndex(
  observations: PriceObservation[],
  maxAgeDays: number,
  now: Date = new Date()
): PriceIndex {
  // 1) mediana por produto, usando todas as observações
  const byProduct = new Map<string, number[]>();
  for (const o of observations) {
    const arr = byProduct.get(o.productId) ?? [];
    arr.push(o.price);
    byProduct.set(o.productId, arr);
  }
  const medians = new Map<string, number>();
  for (const [id, prices] of byProduct) medians.set(id, median(prices));

  // 2) quarentena + mais recente por produto/loja
  const quarantined: PriceObservation[] = [];
  const latest = new Map<string, PriceObservation>();
  for (const o of observations) {
    const med = medians.get(o.productId) ?? o.price;
    if (o.price < med * OUTLIER_LOW || o.price > med * OUTLIER_HIGH) {
      quarantined.push(o);
      continue;
    }
    const key = `${o.productId}|${o.storeId}`;
    const current = latest.get(key);
    if (!current || o.observedAt > current.observedAt) latest.set(key, o);
  }

  const quarantinedIds = new Set(quarantined.map((o) => o.id));

  // 3) mediana final só com o preço vigente de cada loja
  const currentByProduct = new Map<string, number[]>();
  for (const o of latest.values()) {
    const arr = currentByProduct.get(o.productId) ?? [];
    arr.push(o.price);
    currentByProduct.set(o.productId, arr);
  }

  return {
    quote(productId, storeId) {
      const o = latest.get(`${productId}|${storeId}`);
      if (!o) return undefined;
      const ageDays = Math.max(0, Math.floor((now.getTime() - new Date(o.observedAt).getTime()) / DAY_MS));
      return {
        productId,
        storeId,
        price: o.price,
        observedAt: o.observedAt,
        ageDays,
        stale: ageDays > maxAgeDays,
      };
    },
    medianPrice(productId) {
      const arr = currentByProduct.get(productId);
      return arr?.length ? median(arr) : undefined;
    },
    quarantined,
    isQuarantined: (id) => quarantinedIds.has(id),
    validCount: latest.size,
  };
}

export const CATALOG_SIZE = { generics: GENERICS.length, products: PRODUCTS.length };
