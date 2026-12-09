import { productsOfGeneric, getProduct, type Product } from './catalog';
import { distanceKm, type LatLng } from './geo';
import { itemGeneric, pendingItems, type ListItem, type ShoppingList } from './lists';
import type { PriceIndex, PriceQuote } from './prices';
import { isStoreOpen, type Store } from './stores';
import { packsNeeded, unitPrice } from './units';

/**
 * Comparação da cesta entre mercados.
 *
 * Regras:
 * 1. Entram só os itens NÃO comprados da lista.
 * 2. Entram só mercados dentro do raio (distância em linha reta a partir do
 *    bairro do usuário) e, se a opção estiver ligada, abertos agora.
 * 3. Item genérico: o mercado entra com o produto que dá o MENOR CUSTO para a
 *    quantidade pedida (embalagens arredondadas para cima). Empate → menor R$/unidade.
 *    Item de marca: só aquele produto conta.
 * 4. Item sem preço no mercado = FALTANTE. Para comparar de forma justa, o
 *    faltante é estimado pela mediana da cidade (total "comparável").
 * 5. Mercado com cobertura abaixo de MIN_COVERAGE fica fora do ranking
 *    (aparece como "cobertura insuficiente").
 * 6. Ordenação conforme a prioridade das configurações:
 *    - total-price: menor total comparável;
 *    - closest:     menor distância;
 *    - balanced:    total comparável + custo de deslocamento
 *                   (ida e volta × TRAVEL_COST_PER_KM).
 * 7. Economia = total comparável do mercado mais caro do ranking − do vencedor.
 * 8. DIVIDIR EM 2 MERCADOS: testa todos os pares no raio; cada item vai para o
 *    mais barato do par. Conta o deslocamento da rota casa → A → B → casa.
 *    Só sugere se, já com deslocamento, economizar pelo menos SPLIT_MIN_SAVINGS
 *    e SPLIT_MIN_PCT% em relação ao melhor mercado único (também com deslocamento),
 *    e se cada mercado do par ficar com pelo menos 1 item.
 */

export const SPLIT_MIN_SAVINGS = 5;
export const SPLIT_MIN_PCT = 3;

export const MIN_COVERAGE = 0.5;
/** R$ por km rodado (combustível aproximado). Ida e volta conta 2×. */
export const TRAVEL_COST_PER_KM = 0.75;

export type SortPriority = 'total-price' | 'balanced' | 'closest';

export interface CompareOptions {
  origin: LatLng;
  radiusKm: number;
  onlyOpenStores: boolean;
  sortPriority: SortPriority;
  now?: Date;
  /** Limites da sugestão de divisão (padrão: SPLIT_MIN_SAVINGS / SPLIT_MIN_PCT). */
  splitMinSavings?: number;
  splitMinPct?: number;
}

export interface BasketLine {
  item: ListItem;
  product: Product;
  packs: number;
  quote: PriceQuote;
  cost: number;
  unitPrice: number;
}

export interface MissingLine {
  item: ListItem;
  /** Estimativa pela mediana da cidade; undefined se nenhum mercado tem preço. */
  estimate?: number;
}

export interface StoreBasket {
  store: Store;
  distanceKm: number;
  open: boolean;
  lines: BasketLine[];
  missing: MissingLine[];
  /** Soma só do que o mercado tem. */
  foundTotal: number;
  /** foundTotal + faltantes estimados — base do ranking. */
  comparableTotal: number;
  travelCost: number;
  /** comparableTotal + travelCost (usado na prioridade "balanced"). */
  balancedScore: number;
  coverage: number;
  staleCount: number;
  eligible: boolean;
}

export interface SplitSuggestion {
  a: Store;
  b: Store;
  linesA: BasketLine[];
  linesB: BasketLine[];
  /** Itens que nenhum dos dois tem (entram estimados pela mediana). */
  missing: MissingLine[];
  goodsTotal: number;
  travelCost: number;
  total: number;
  /** Melhor mercado único + deslocamento, para comparação. */
  singleTotal: number;
  savings: number;
}

export interface CompareResult {
  ranked: StoreBasket[];
  /** Dentro do raio, mas com cobertura insuficiente. */
  insufficient: StoreBasket[];
  /** Fora do raio ou fechados (não entram). */
  excludedCount: number;
  itemCount: number;
  best?: StoreBasket;
  savings: number;
  /** Itens que nenhum mercado no raio tem. */
  unpricedItems: ListItem[];
  split?: SplitSuggestion;
}

function bestLineForItem(item: ListItem, storeId: string, index: PriceIndex): BasketLine | undefined {
  const generic = itemGeneric(item);
  if (!generic) return undefined;

  const candidates: Product[] =
    item.kind === 'product' ? [getProduct(item.productId)].filter((p): p is Product => !!p) : productsOfGeneric(generic.key);

  let best: BasketLine | undefined;
  for (const product of candidates) {
    const quote = index.quote(product.id, storeId);
    if (!quote) continue;
    const packs = item.kind === 'product' ? item.quantity : packsNeeded(product, item.quantity);
    const cost = Math.round(packs * quote.price * 100) / 100;
    const up = unitPrice(product, quote.price);
    if (!best || cost < best.cost || (cost === best.cost && up < best.unitPrice)) {
      best = { item, product, packs, quote, cost, unitPrice: up };
    }
  }
  return best;
}

function median(values: number[]): number | undefined {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function compareBasket(
  list: ShoppingList,
  stores: Store[],
  index: PriceIndex,
  options: CompareOptions
): CompareResult {
  const now = options.now ?? new Date();
  const items = pendingItems(list);

  const inScope = stores
    .map((store) => ({ store, distanceKm: distanceKm(options.origin, store.position), open: isStoreOpen(store, now) }))
    .filter((s) => s.distanceKm <= options.radiusKm && (!options.onlyOpenStores || s.open));
  const excludedCount = stores.length - inScope.length;

  // Linhas por mercado
  const perStore = inScope.map((s) => {
    const lines: BasketLine[] = [];
    const missingItems: ListItem[] = [];
    for (const item of items) {
      const line = bestLineForItem(item, s.store.id, index);
      if (line) lines.push(line);
      else missingItems.push(item);
    }
    return { ...s, lines, missingItems };
  });

  // Estimativa de cada item = mediana do melhor custo entre os mercados no raio
  const estimates = new Map<string, number | undefined>();
  for (const item of items) {
    const costs = perStore.flatMap((s) => s.lines.filter((l) => l.item.id === item.id).map((l) => l.cost));
    estimates.set(item.id, median(costs));
  }
  const unpricedItems = items.filter((item) => estimates.get(item.id) === undefined);

  const baskets: StoreBasket[] = perStore.map((s) => {
    const foundTotal = s.lines.reduce((sum, l) => sum + l.cost, 0);
    const missing = s.missingItems.map((item) => ({ item, estimate: estimates.get(item.id) }));
    const comparableTotal = foundTotal + missing.reduce((sum, m) => sum + (m.estimate ?? 0), 0);
    const travelCost = s.distanceKm * 2 * TRAVEL_COST_PER_KM;
    // Itens que ninguém tem não penalizam a cobertura de nenhum mercado.
    const countable = items.length - unpricedItems.length;
    const coverage = countable > 0 ? s.lines.length / countable : 0;
    return {
      store: s.store,
      distanceKm: s.distanceKm,
      open: s.open,
      lines: s.lines,
      missing,
      foundTotal: Math.round(foundTotal * 100) / 100,
      comparableTotal: Math.round(comparableTotal * 100) / 100,
      travelCost: Math.round(travelCost * 100) / 100,
      balancedScore: Math.round((comparableTotal + travelCost) * 100) / 100,
      coverage,
      staleCount: s.lines.filter((l) => l.quote.stale).length,
      eligible: coverage >= MIN_COVERAGE,
    };
  });

  const sorters: Record<SortPriority, (a: StoreBasket, b: StoreBasket) => number> = {
    'total-price': (a, b) => a.comparableTotal - b.comparableTotal || b.coverage - a.coverage || a.distanceKm - b.distanceKm,
    closest: (a, b) => a.distanceKm - b.distanceKm || a.comparableTotal - b.comparableTotal,
    balanced: (a, b) => a.balancedScore - b.balancedScore || a.distanceKm - b.distanceKm,
  };

  const ranked = baskets.filter((b) => b.eligible).sort(sorters[options.sortPriority]);
  const insufficient = baskets.filter((b) => !b.eligible).sort((a, b) => b.coverage - a.coverage);
  const best = ranked[0];
  const priciest = ranked.reduce((max, b) => Math.max(max, b.comparableTotal), 0);

  // Dividir em 2 mercados
  let split: SplitSuggestion | undefined;
  const singleBest = [...baskets].filter((b) => b.eligible).sort((x, y) => x.balancedScore - y.balancedScore)[0];
  if (singleBest && perStore.length >= 2) {
    const singleTotal = singleBest.balancedScore;
    for (let i = 0; i < perStore.length; i++) {
      for (let j = i + 1; j < perStore.length; j++) {
        const A = perStore[i];
        const B = perStore[j];
        const linesA: BasketLine[] = [];
        const linesB: BasketLine[] = [];
        const missing: MissingLine[] = [];
        for (const item of items) {
          const la = A.lines.find((l) => l.item.id === item.id);
          const lb = B.lines.find((l) => l.item.id === item.id);
          if (la && (!lb || la.cost <= lb.cost)) linesA.push(la);
          else if (lb) linesB.push(lb);
          else missing.push({ item, estimate: estimates.get(item.id) });
        }
        if (!linesA.length || !linesB.length) continue;
        const goodsTotal =
          linesA.reduce((s2, l) => s2 + l.cost, 0) +
          linesB.reduce((s2, l) => s2 + l.cost, 0) +
          missing.reduce((s2, m) => s2 + (m.estimate ?? 0), 0);
        const routeKm = A.distanceKm + distanceKm(A.store.position, B.store.position) + B.distanceKm;
        const travelCost = routeKm * TRAVEL_COST_PER_KM;
        const total = goodsTotal + travelCost;
        const savings = singleTotal - total;
        const minSavings = options.splitMinSavings ?? SPLIT_MIN_SAVINGS;
        const minPct = options.splitMinPct ?? SPLIT_MIN_PCT;
        if (savings < minSavings || (savings / singleTotal) * 100 < minPct) continue;
        if (!split || total < split.total) {
          const round = (v: number) => Math.round(v * 100) / 100;
          split = {
            a: A.store,
            b: B.store,
            linesA,
            linesB,
            missing,
            goodsTotal: round(goodsTotal),
            travelCost: round(travelCost),
            total: round(total),
            singleTotal: round(singleTotal),
            savings: round(savings),
          };
        }
      }
    }
  }

  return {
    split,
    ranked,
    insufficient,
    excludedCount,
    itemCount: items.length,
    best,
    savings: best ? Math.max(0, Math.round((priciest - best.comparableTotal) * 100) / 100) : 0,
    unpricedItems,
  };
}

/** Quantos mercados estão no raio a partir da origem. */
export function storesInRadius(stores: Store[], origin: LatLng, radiusKm: number): Store[] {
  return stores.filter((s) => distanceKm(origin, s.position) <= radiusKm);
}
