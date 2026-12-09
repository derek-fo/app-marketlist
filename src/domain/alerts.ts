import { getGeneric, getProduct } from './catalog';
import { distanceKm, type LatLng } from './geo';
import { currentQuotes, observationUnitPrice } from './history';
import { itemGeneric, pendingItems, type ShoppingList } from './lists';
import type { PriceIndex, PriceObservation } from './prices';
import type { Store } from './stores';

/**
 * Alertas de preço (configuração "Alertas de queda de preço").
 *
 * Só para itens PENDENTES das listas do usuário e mercados DENTRO DO RAIO.
 * Dois tipos:
 * - QUEDA: o preço vigente de um produto num mercado ficou DROP_MIN_PCT% ou
 *   mais abaixo do preço anterior registrado no MESMO mercado.
 * - OFERTA: o melhor preço do item no raio está DEAL_MIN_PCT% ou mais abaixo
 *   da mediana da cidade (R$ por kg/L/un).
 * O preço que dispara o alerta precisa ser recente (até FRESH_DAYS dias).
 * Cada alerta tem id estável (produto + mercado + data do preço): dispensado,
 * não volta; um preço novo gera um alerta novo. No máximo MAX_ALERTS, os
 * maiores descontos primeiro.
 */

export const DROP_MIN_PCT = 8;
export const DEAL_MIN_PCT = 15;
export const FRESH_DAYS = 3;
export const MAX_ALERTS = 6;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface PriceAlert {
  id: string;
  kind: 'drop' | 'deal';
  genericKey: string;
  productId: string;
  storeId: string;
  storeName: string;
  price: number;
  unitPrice: number;
  /** Preço anterior (queda) ou mediana da cidade em R$/unidade (oferta). */
  reference: number;
  pct: number;
  observedAt: string;
}

function median(values: number[]): number | undefined {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function computeAlerts(
  lists: ShoppingList[],
  stores: Store[],
  observations: PriceObservation[],
  index: PriceIndex,
  origin: LatLng,
  radiusKm: number,
  now: Date = new Date()
): PriceAlert[] {
  const genericKeys = new Set<string>();
  for (const list of lists) for (const item of pendingItems(list)) {
    const key = itemGeneric(item)?.key;
    if (key) genericKeys.add(key);
  }
  if (!genericKeys.size) return [];

  const inRadius = stores.filter((s) => distanceKm(origin, s.position) <= radiusKm);
  const radiusIds = new Set(inRadius.map((s) => s.id));
  const storeName = new Map(stores.map((s) => [s.id, s.name]));
  const fresh = (iso: string) => now.getTime() - new Date(iso).getTime() <= FRESH_DAYS * DAY_MS;
  const alerts = new Map<string, PriceAlert>();

  // QUEDA: histórico por produto+mercado (sem quarentena), do mais novo para o mais velho.
  const history = new Map<string, PriceObservation[]>();
  for (const o of observations) {
    if (!radiusIds.has(o.storeId) || index.isQuarantined(o.id)) continue;
    const generic = getProduct(o.productId)?.genericKey;
    if (!generic || !genericKeys.has(generic)) continue;
    const key = `${o.productId}|${o.storeId}`;
    const arr = history.get(key) ?? [];
    arr.push(o);
    history.set(key, arr);
  }
  for (const arr of history.values()) {
    arr.sort((a, b) => (a.observedAt < b.observedAt ? 1 : -1));
    const [latest, ...older] = arr;
    // Anterior = a observação mais recente de um dia diferente com preço diferente.
    const previous = older.find((o) => o.observedAt.slice(0, 10) !== latest.observedAt.slice(0, 10));
    if (!latest || !previous || !fresh(latest.observedAt) || previous.price <= latest.price) continue;
    const pct = ((previous.price - latest.price) / previous.price) * 100;
    if (pct < DROP_MIN_PCT) continue;
    const product = getProduct(latest.productId)!;
    const id = `drop|${latest.productId}|${latest.storeId}|${latest.observedAt}`;
    alerts.set(id, {
      id,
      kind: 'drop',
      genericKey: product.genericKey,
      productId: product.id,
      storeId: latest.storeId,
      storeName: storeName.get(latest.storeId) ?? latest.storeId,
      price: latest.price,
      unitPrice: observationUnitPrice(latest) ?? latest.price,
      reference: previous.price,
      pct,
      observedAt: latest.observedAt,
    });
  }

  // OFERTA: melhor preço do item no raio vs. mediana da cidade (todos os mercados).
  for (const key of genericKeys) {
    const cityQuotes = currentQuotes(key, stores, index, origin);
    const cityMedian = median(cityQuotes.map((q) => q.unitPrice));
    const best = cityQuotes.find((q) => radiusIds.has(q.store.id) && !q.quote.stale && fresh(q.quote.observedAt));
    if (!best || cityMedian === undefined || cityQuotes.length < 3) continue;
    const pct = ((cityMedian - best.unitPrice) / cityMedian) * 100;
    if (pct < DEAL_MIN_PCT) continue;
    const id = `deal|${best.product.id}|${best.store.id}|${best.quote.observedAt}`;
    // Mesma oferta já coberta por um alerta de queda? Mantém o de queda.
    if ([...alerts.values()].some((a) => a.productId === best.product.id && a.storeId === best.store.id)) continue;
    alerts.set(id, {
      id,
      kind: 'deal',
      genericKey: key,
      productId: best.product.id,
      storeId: best.store.id,
      storeName: best.store.name,
      price: best.quote.price,
      unitPrice: best.unitPrice,
      reference: cityMedian,
      pct,
      observedAt: best.quote.observedAt,
    });
  }

  // Um alerta por item genérico + mercado (o de maior desconto).
  const best = new Map<string, PriceAlert>();
  for (const a of alerts.values()) {
    const key = `${a.genericKey}|${a.storeId}`;
    const cur = best.get(key);
    if (!cur || a.pct > cur.pct) best.set(key, a);
  }
  return [...best.values()].sort((a, b) => b.pct - a.pct).slice(0, MAX_ALERTS);
}

export function alertTitle(a: PriceAlert): string {
  return getGeneric(a.genericKey)?.label ?? 'Item';
}
