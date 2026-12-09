import { getGeneric, getProduct, type Category, type GenericItem, type Product } from './catalog';

/**
 * Lista de compras.
 *
 * Regras:
 * - Nome obrigatório, 1 a 40 caracteres. Máximo de MAX_LISTS listas por usuário.
 * - Item GENÉRICO ("arroz, qualquer marca"): quantidade na unidade de referência
 *   (kg, L, un). Na comparação, cada mercado entra com a opção mais barata.
 * - Item de PRODUTO ESPECÍFICO (marca/embalagem): quantidade em embalagens, inteira.
 * - Adicionar algo que já está na lista SOMA a quantidade em vez de duplicar.
 * - Quantidade: maior que zero e no máximo MAX_QTY. Zerar remove o item.
 * - Itens marcados como comprados saem da comparação de preços.
 * - Máximo de MAX_ITEMS itens por lista.
 */

export const MAX_LISTS = 20;
export const MAX_ITEMS = 80;
export const MAX_QTY = 99;
export const LIST_NAME_MAX = 40;

export type ListItem =
  | { id: string; kind: 'generic'; genericKey: string; quantity: number; checked: boolean }
  | { id: string; kind: 'product'; productId: string; quantity: number; checked: boolean };

export interface ShoppingList {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  items: ListItem[];
}

export type AddItemInput = { kind: 'generic'; genericKey: string } | { kind: 'product'; productId: string };

export class ListRuleError extends Error {}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const touch = (list: ShoppingList, items: ListItem[]): ShoppingList => ({
  ...list,
  items,
  updatedAt: new Date().toISOString(),
});

export function validateListName(raw: string): string {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (!name) throw new ListRuleError('Dê um nome para a lista.');
  if (name.length > LIST_NAME_MAX) throw new ListRuleError(`Nome com no máximo ${LIST_NAME_MAX} caracteres.`);
  return name;
}

export function createList(rawName: string, existing: ShoppingList[]): ShoppingList {
  if (existing.length >= MAX_LISTS) {
    throw new ListRuleError(`Limite de ${MAX_LISTS} listas atingido. Exclua uma lista antiga.`);
  }
  const now = new Date().toISOString();
  return { id: newId('LST'), name: validateListName(rawName), createdAt: now, updatedAt: now, items: [] };
}

export function duplicateList(source: ShoppingList, existing: ShoppingList[]): ShoppingList {
  const base = `${source.name} (cópia)`.slice(0, LIST_NAME_MAX);
  const copy = createList(base, existing);
  return {
    ...copy,
    items: source.items.map((item) => ({ ...item, id: newId('ITM'), checked: false })),
  };
}

export function itemGeneric(item: ListItem): GenericItem | undefined {
  if (item.kind === 'generic') return getGeneric(item.genericKey);
  const product = getProduct(item.productId);
  return product ? getGeneric(product.genericKey) : undefined;
}

export function itemProduct(item: ListItem): Product | undefined {
  return item.kind === 'product' ? getProduct(item.productId) : undefined;
}

export function itemLabel(item: ListItem): string {
  return item.kind === 'product' ? (getProduct(item.productId)?.name ?? 'Produto removido') : (getGeneric(item.genericKey)?.label ?? 'Item removido');
}

export function itemCategory(item: ListItem): Category {
  return itemGeneric(item)?.category ?? 'mercearia';
}

/** Passo do +/− conforme a unidade. */
export function qtyStep(item: ListItem): number {
  if (item.kind === 'product') return 1;
  const generic = getGeneric(item.genericKey);
  if (!generic || generic.refUnit === 'un') return 1;
  return item.quantity < 1 || generic.defaultQty < 1 ? 0.1 : 0.5;
}

function clampQty(item: ListItem, qty: number): number {
  const rounded = item.kind === 'product' || itemGeneric(item)?.refUnit === 'un' ? Math.round(qty) : Math.round(qty * 100) / 100;
  return Math.min(MAX_QTY, rounded);
}

const sameTarget = (item: ListItem, input: AddItemInput) =>
  item.kind === input.kind &&
  (item.kind === 'generic' ? item.genericKey === (input as { genericKey: string }).genericKey : item.productId === (input as { productId: string }).productId);

export function addItem(list: ShoppingList, input: AddItemInput): ShoppingList {
  const generic = input.kind === 'generic' ? getGeneric(input.genericKey) : undefined;
  const product = input.kind === 'product' ? getProduct(input.productId) : undefined;
  if (!generic && !product) throw new ListRuleError('Item não encontrado no catálogo.');

  const increment = input.kind === 'generic' ? generic!.defaultQty : 1;
  const existing = list.items.find((item) => sameTarget(item, input));
  if (existing) {
    return touch(
      list,
      list.items.map((item) =>
        item.id === existing.id ? { ...item, quantity: clampQty(item, item.quantity + increment), checked: false } : item
      )
    );
  }

  if (list.items.length >= MAX_ITEMS) throw new ListRuleError(`A lista já tem ${MAX_ITEMS} itens.`);
  const item: ListItem =
    input.kind === 'generic'
      ? { id: newId('ITM'), kind: 'generic', genericKey: input.genericKey, quantity: increment, checked: false }
      : { id: newId('ITM'), kind: 'product', productId: input.productId, quantity: 1, checked: false };
  return touch(list, [...list.items, item]);
}

export function setItemQty(list: ShoppingList, itemId: string, qty: number): ShoppingList {
  if (qty <= 0) return removeItem(list, itemId);
  return touch(
    list,
    list.items.map((item) => (item.id === itemId ? { ...item, quantity: clampQty(item, qty) } : item))
  );
}

export function stepItemQty(list: ShoppingList, itemId: string, direction: 1 | -1): ShoppingList {
  const item = list.items.find((i) => i.id === itemId);
  if (!item) return list;
  const step = qtyStep(item);
  return setItemQty(list, itemId, Math.round((item.quantity + direction * step) * 100) / 100);
}

export function toggleItem(list: ShoppingList, itemId: string): ShoppingList {
  return touch(
    list,
    list.items.map((item) => (item.id === itemId ? { ...item, checked: !item.checked } : item))
  );
}

export function removeItem(list: ShoppingList, itemId: string): ShoppingList {
  return touch(list, list.items.filter((item) => item.id !== itemId));
}

export function clearChecked(list: ShoppingList): ShoppingList {
  return touch(list, list.items.filter((item) => !item.checked));
}

/** Itens pendentes (não comprados) — os que entram na comparação. */
export function pendingItems(list: ShoppingList): ListItem[] {
  return list.items.filter((item) => !item.checked);
}

/**
 * Sugestões: genéricos que o usuário mais coloca nas listas e que ainda não
 * estão nesta. Sem histórico, sugere os itens básicos da cesta.
 */
const STAPLES = ['arroz', 'feijao', 'leite', 'cafe', 'acucar', 'oleo', 'ovos', 'pao-frances', 'banana', 'papel-higienico'];

export function suggestItems(current: ShoppingList, all: ShoppingList[], limit = 6): string[] {
  const inList = new Set(current.items.map((item) => itemGeneric(item)?.key));
  const freq = new Map<string, number>();
  for (const list of all) {
    if (list.id === current.id) continue;
    for (const item of list.items) {
      const key = itemGeneric(item)?.key;
      if (key) freq.set(key, (freq.get(key) ?? 0) + 1);
    }
  }
  const byHistory = [...freq.entries()].sort((a, b) => b[1] - a[1]).map(([key]) => key);
  const ordered = [...byHistory, ...STAPLES];
  return [...new Set(ordered)].filter((key) => !inList.has(key)).slice(0, limit);
}

/** Produtos distintos acompanhados em todas as listas (estatística do perfil). */
export function trackedGenericCount(lists: ShoppingList[]): number {
  const keys = new Set<string>();
  for (const list of lists) for (const item of list.items) {
    const key = itemGeneric(item)?.key;
    if (key) keys.add(key);
  }
  return keys.size;
}
