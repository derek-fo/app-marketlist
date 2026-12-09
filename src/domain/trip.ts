import { getProduct, productsOfGeneric, type Product } from './catalog';
import type { StoreBasket } from './compare';
import { itemGeneric, itemLabel, pendingItems, type ShoppingList } from './lists';
import { OUTLIER_HIGH, OUTLIER_LOW, type PriceIndex, type PriceObservation } from './prices';
import { packsNeeded, unitPrice } from './units';

/**
 * Modo Mercado (compra em andamento).
 *
 * Regras:
 * - Uma compra ativa por vez, sempre num mercado escolhido. A compra é uma
 *   FOTO dos itens pendentes da lista no início (mudanças na lista depois não
 *   entram).
 * - Cada item começa com o preço esperado: o preço vigente do mercado ou, se o
 *   mercado não tem registro, a mediana da cidade (marcado como estimativa).
 * - "Peguei" usa o preço esperado ou o preço digitado da gôndola (por
 *   embalagem, entre R$ 0,01 e MAX_SHELF_PRICE). Item sem preço conhecido
 *   exige digitar.
 * - "Em falta" tira o item do total; ele continua pendente na lista.
 * - Orçamento opcional: AVISO quando o gasto chega a 90% ou a projeção
 *   (gasto + pendentes) passa do orçamento; ESTOUROU quando o gasto passa.
 * - Finalizar exige pelo menos 1 item pego. Itens pegos ficam marcados como
 *   comprados na lista. Cada preço pego vira observação 'manual' daquele
 *   mercado — exceto o que cair na quarentena (< 40% ou > 250% da mediana),
 *   que fica só no total da compra.
 * - Compra aberta há mais de TRIP_STALE_HOURS aparece como esquecida.
 * - Cancelar descarta tudo. Histórico guarda as últimas MAX_TRIP_HISTORY.
 */

export const MAX_SHELF_PRICE = 2000;
export const MAX_BUDGET = 99999;
export const BUDGET_WARN_PCT = 0.9;
export const TRIP_STALE_HOURS = 12;
export const MAX_TRIP_HISTORY = 30;

export type TripLineStatus = 'pending' | 'taken' | 'missing';

export interface TripLine {
  id: string;
  itemId: string;
  label: string;
  genericKey: string;
  productId: string;
  productName: string;
  packs: number;
  /** Preço esperado por embalagem. */
  expectedPrice?: number;
  /** true quando o esperado veio da mediana da cidade. */
  estimated: boolean;
  /** Preço pago por embalagem (só em 'taken'). */
  paidPrice?: number;
  status: TripLineStatus;
}

export interface ShoppingTrip {
  id: string;
  listId: string;
  listName: string;
  storeId: string;
  storeName: string;
  startedAt: string;
  finishedAt?: string;
  budget?: number;
  lines: TripLine[];
  /** Preenchido ao finalizar. */
  recordedPrices?: number;
  rejectedPrices?: number;
}

export class TripRuleError extends Error {}

const round2 = (v: number) => Math.round(v * 100) / 100;
const newId = () => `TRP-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** Produto de referência quando o mercado não tem o genérico: menor R$/unidade na cidade. */
function referenceProduct(genericKey: string, index: PriceIndex): { product: Product; price?: number } | undefined {
  let best: { product: Product; price?: number; up: number } | undefined;
  for (const product of productsOfGeneric(genericKey)) {
    const med = index.medianPrice(product.id);
    const up = med === undefined ? Infinity : unitPrice(product, med);
    if (!best || up < best.up) best = { product, price: med, up };
  }
  return best && { product: best.product, price: best.price };
}

export function startTrip(list: ShoppingList, basket: StoreBasket, index: PriceIndex, now: Date = new Date()): ShoppingTrip {
  const pending = pendingItems(list);
  if (!pending.length) throw new TripRuleError('Nenhum item pendente nesta lista.');

  const lines: TripLine[] = [];
  for (const item of pending) {
    const generic = itemGeneric(item);
    if (!generic) continue;
    const found = basket.lines.find((l) => l.item.id === item.id);
    if (found) {
      lines.push({
        id: `${item.id}`,
        itemId: item.id,
        label: itemLabel(item),
        genericKey: generic.key,
        productId: found.product.id,
        productName: found.product.name,
        packs: found.packs,
        expectedPrice: found.quote.price,
        estimated: false,
        status: 'pending',
      });
      continue;
    }
    const ref =
      item.kind === 'product'
        ? (() => {
            const p = getProduct(item.productId);
            return p ? { product: p, price: index.medianPrice(p.id) } : undefined;
          })()
        : referenceProduct(generic.key, index);
    if (!ref) continue;
    lines.push({
      id: `${item.id}`,
      itemId: item.id,
      label: itemLabel(item),
      genericKey: generic.key,
      productId: ref.product.id,
      productName: ref.product.name,
      packs: item.kind === 'product' ? item.quantity : packsNeeded(ref.product, item.quantity),
      expectedPrice: ref.price,
      estimated: true,
      status: 'pending',
    });
  }
  if (!lines.length) throw new TripRuleError('Nenhum item da lista tem produto no catálogo.');

  return {
    id: newId(),
    listId: list.id,
    listName: list.name,
    storeId: basket.store.id,
    storeName: basket.store.name,
    startedAt: now.toISOString(),
    lines,
  };
}

export function validateShelfPrice(value: number): number {
  if (!Number.isFinite(value) || value <= 0) throw new TripRuleError('Informe o preço da gôndola.');
  if (value > MAX_SHELF_PRICE) throw new TripRuleError(`Preço acima do limite (R$ ${MAX_SHELF_PRICE}).`);
  return round2(value);
}

function mapLine(trip: ShoppingTrip, lineId: string, fn: (l: TripLine) => TripLine): ShoppingTrip {
  if (!trip.lines.some((l) => l.id === lineId)) throw new TripRuleError('Item não encontrado na compra.');
  return { ...trip, lines: trip.lines.map((l) => (l.id === lineId ? fn(l) : l)) };
}

/** Marca como pego. Sem preço digitado, usa o esperado. */
export function takeLine(trip: ShoppingTrip, lineId: string, shelfPrice?: number): ShoppingTrip {
  return mapLine(trip, lineId, (l) => {
    const price = shelfPrice ?? l.expectedPrice;
    if (price === undefined) throw new TripRuleError('Sem preço conhecido: digite o preço da gôndola.');
    return { ...l, status: 'taken', paidPrice: validateShelfPrice(price) };
  });
}

export function markMissing(trip: ShoppingTrip, lineId: string): ShoppingTrip {
  return mapLine(trip, lineId, (l) => ({ ...l, status: 'missing', paidPrice: undefined }));
}

export function resetLine(trip: ShoppingTrip, lineId: string): ShoppingTrip {
  return mapLine(trip, lineId, (l) => ({ ...l, status: 'pending', paidPrice: undefined }));
}

export function setBudget(trip: ShoppingTrip, value: number | undefined): ShoppingTrip {
  if (value === undefined || value === 0 || Number.isNaN(value)) return { ...trip, budget: undefined };
  if (value < 0 || value > MAX_BUDGET) throw new TripRuleError(`Orçamento entre R$ 1 e R$ ${MAX_BUDGET}.`);
  return { ...trip, budget: round2(value) };
}

export type BudgetStatus = 'none' | 'ok' | 'warn' | 'over';

export interface TripTotals {
  spent: number;
  /** O que esperávamos pagar pelos itens pegos. */
  expectedForTaken: number;
  /** gasto + pendentes pelo preço esperado. */
  projected: number;
  taken: number;
  pending: number;
  missing: number;
  budgetStatus: BudgetStatus;
}

export function tripTotals(trip: ShoppingTrip): TripTotals {
  let spent = 0;
  let expectedForTaken = 0;
  let pendingCost = 0;
  let taken = 0;
  let pending = 0;
  let missing = 0;
  for (const l of trip.lines) {
    if (l.status === 'taken') {
      taken++;
      spent += (l.paidPrice ?? 0) * l.packs;
      expectedForTaken += (l.expectedPrice ?? l.paidPrice ?? 0) * l.packs;
    } else if (l.status === 'pending') {
      pending++;
      pendingCost += (l.expectedPrice ?? 0) * l.packs;
    } else missing++;
  }
  spent = round2(spent);
  const projected = round2(spent + pendingCost);
  let budgetStatus: BudgetStatus = 'none';
  if (trip.budget) {
    if (spent > trip.budget) budgetStatus = 'over';
    else if (spent >= trip.budget * BUDGET_WARN_PCT || projected > trip.budget) budgetStatus = 'warn';
    else budgetStatus = 'ok';
  }
  return { spent, expectedForTaken: round2(expectedForTaken), projected, taken, pending, missing, budgetStatus };
}

export function isTripStale(trip: ShoppingTrip, now: Date = new Date()): boolean {
  return now.getTime() - new Date(trip.startedAt).getTime() > TRIP_STALE_HOURS * 3600_000;
}

/** Preço fora da faixa da quarentena: entra no total, mas não vai para a base. */
export function isSuspiciousPrice(productId: string, price: number, index: PriceIndex): boolean {
  const med = index.medianPrice(productId);
  return med !== undefined && (price < med * OUTLIER_LOW || price > med * OUTLIER_HIGH);
}

export interface FinishResult {
  trip: ShoppingTrip;
  observations: PriceObservation[];
  /** Itens da lista a marcar como comprados. */
  checkedItemIds: string[];
}

export function finishTrip(trip: ShoppingTrip, index: PriceIndex, now: Date = new Date()): FinishResult {
  const taken = trip.lines.filter((l) => l.status === 'taken' && l.paidPrice !== undefined);
  if (!taken.length) throw new TripRuleError('Nenhum item marcado como pego. Para desistir, cancele a compra.');

  const observedAt = now.toISOString();
  const observations: PriceObservation[] = [];
  let rejected = 0;
  for (const l of taken) {
    if (isSuspiciousPrice(l.productId, l.paidPrice!, index)) {
      rejected++;
      continue;
    }
    observations.push({
      id: `man-${trip.id}-${l.id}`,
      productId: l.productId,
      storeId: trip.storeId,
      price: l.paidPrice!,
      observedAt,
      source: 'manual',
    });
  }
  return {
    trip: { ...trip, finishedAt: observedAt, recordedPrices: observations.length, rejectedPrices: rejected },
    observations,
    checkedItemIds: taken.map((l) => l.itemId),
  };
}
