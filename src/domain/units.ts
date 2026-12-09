import type { PackUnit, Product, RefUnit } from './catalog';

/** Converte o tamanho da embalagem para a unidade de referência (g→kg, ml→L). */
export function sizeInRefUnit(size: number, unit: PackUnit): number {
  if (unit === 'g' || unit === 'ml') return size / 1000;
  return size;
}

/** Preço por unidade de referência (R$/kg, R$/L, R$/un). */
export function unitPrice(product: Product, packPrice: number): number {
  const size = sizeInRefUnit(product.size, product.unit);
  return size > 0 ? packPrice / size : packPrice;
}

/**
 * Quantas embalagens comprar para cobrir a quantidade pedida.
 * Ex.: pediu 5 kg de arroz, embalagem de 1 kg → 5; embalagem de 5 kg → 1.
 * Sempre arredonda para cima (ninguém compra meia embalagem) e no mínimo 1.
 */
export function packsNeeded(product: Product, qtyInRefUnit: number): number {
  const size = sizeInRefUnit(product.size, product.unit);
  if (size <= 0) return Math.max(1, Math.ceil(qtyInRefUnit));
  // Tolerância para não virar 2 embalagens por erro de ponto flutuante (0,9/0,9).
  return Math.max(1, Math.ceil(qtyInRefUnit / size - 1e-9));
}

export function formatQty(qty: number, unit: RefUnit | PackUnit): string {
  if (unit === 'un') return `${qty} un`;
  if (unit === 'kg' && qty < 1) return `${Math.round(qty * 1000)} g`;
  if (unit === 'L' && qty < 1) return `${Math.round(qty * 1000)} ml`;
  const text = Number.isInteger(qty) ? String(qty) : qty.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return `${text.replace('.', ',')} ${unit}`;
}

export function formatBRL(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function refUnitLabel(unit: RefUnit): string {
  return unit === 'un' ? '/un' : `/${unit}`;
}
