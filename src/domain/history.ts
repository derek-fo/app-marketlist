import { getProduct, productsOfGeneric, type Product } from './catalog';
import { distanceKm, type LatLng } from './geo';
import type { PriceIndex, PriceObservation, PriceQuote } from './prices';
import type { Store } from './stores';
import { unitPrice } from './units';

/**
 * Histórico de preço de um item genérico.
 *
 * Regras:
 * - Tudo em R$ por unidade de referência (kg, L, un), para comparar marcas e
 *   embalagens diferentes do mesmo item.
 * - Série diária dos últimos HISTORY_DAYS dias: menor preço e mediana do dia,
 *   com todas as observações válidas (quarentena fora) de todos os mercados.
 * - Dias sem observação ficam vazios (não inventamos preço).
 * - Tendência = mediana dos últimos 7 dias vs. mediana dos 7 anteriores.
 */

export const HISTORY_DAYS = 21;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface DayPoint {
  day: string; // AAAA-MM-DD
  min?: number;
  median?: number;
  count: number;
}

export interface StoreQuote {
  store: Store;
  distanceKm: number;
  product: Product;
  quote: PriceQuote;
  unitPrice: number;
}

function median(values: number[]): number | undefined {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Preço por unidade de referência de uma observação (ou undefined se o produto sumiu). */
export function observationUnitPrice(o: PriceObservation): number | undefined {
  const product = getProduct(o.productId);
  return product ? unitPrice(product, o.price) : undefined;
}

export function priceSeries(
  genericKey: string,
  observations: PriceObservation[],
  index: PriceIndex,
  now: Date = new Date()
): DayPoint[] {
  const ids = new Set(productsOfGeneric(genericKey).map((p) => p.id));
  const byDay = new Map<string, number[]>();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - (HISTORY_DAYS - 1) * DAY_MS;

  for (const o of observations) {
    if (!ids.has(o.productId) || index.isQuarantined(o.id)) continue;
    const t = new Date(o.observedAt).getTime();
    if (t < start) continue;
    const up = observationUnitPrice(o);
    if (up === undefined) continue;
    const key = dayKey(new Date(t));
    const arr = byDay.get(key) ?? [];
    arr.push(up);
    byDay.set(key, arr);
  }

  const points: DayPoint[] = [];
  for (let i = 0; i < HISTORY_DAYS; i++) {
    const key = dayKey(new Date(start + i * DAY_MS));
    const values = byDay.get(key) ?? [];
    points.push({ day: key, min: values.length ? Math.min(...values) : undefined, median: median(values), count: values.length });
  }
  return points;
}

/** Variação em % (negativa = baixou) entre a última semana e a anterior. */
export function weeklyTrend(points: DayPoint[]): number | undefined {
  const values = (slice: DayPoint[]) => slice.flatMap((p) => (p.median !== undefined ? [p.median] : []));
  const last = median(values(points.slice(-7)));
  const prev = median(values(points.slice(-14, -7)));
  if (last === undefined || prev === undefined || prev === 0) return undefined;
  return ((last - prev) / prev) * 100;
}

/** Preço vigente do genérico em cada mercado (opção mais barata por R$/unidade), do menor para o maior. */
export function currentQuotes(
  genericKey: string,
  stores: Store[],
  index: PriceIndex,
  origin: LatLng
): StoreQuote[] {
  const out: StoreQuote[] = [];
  for (const store of stores) {
    let best: StoreQuote | undefined;
    for (const product of productsOfGeneric(genericKey)) {
      const quote = index.quote(product.id, store.id);
      if (!quote) continue;
      const up = unitPrice(product, quote.price);
      if (!best || up < best.unitPrice) {
        best = { store, distanceKm: distanceKm(origin, store.position), product, quote, unitPrice: up };
      }
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => a.unitPrice - b.unitPrice);
}
