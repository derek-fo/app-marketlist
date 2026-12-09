import type { PelotasSectorId } from '@/theme/tokens';
import type { LatLng } from './geo';

/**
 * Mercados.
 *
 * Regras:
 * - O CNPJ identifica a loja (é o que vem na NFC-e). Lojas da mesma rede
 *   compartilham a raiz do CNPJ (8 primeiros dígitos) e o campo `chain`.
 * - Horário por dia da semana (0 = domingo). `null` = fechado no dia.
 *
 * Nomes, CNPJs e endereços abaixo são FICTÍCIOS: base de demonstração até a
 * leitura de NFC-e alimentar mercados reais.
 */

type Hours = [open: string, close: string] | null;

export interface Store {
  id: string;
  cnpj: string;
  name: string;
  chain?: string;
  sector: PelotasSectorId;
  address: string;
  position: LatLng;
  /** Ausente em mercados aprendidos pela nota (horário desconhecido). */
  hours?: [Hours, Hours, Hours, Hours, Hours, Hours, Hours];
  /** Só para gerar preços de demonstração: nível de preço e fração do catálogo que a loja tem. */
  demo?: { priceFactor: number; coverage: number };
  /** Mercado criado a partir de uma NFC-e lida. */
  learned?: boolean;
}

const WEEK_8_22: Store['hours'] = [['08:00', '13:00'], ['08:00', '22:00'], ['08:00', '22:00'], ['08:00', '22:00'], ['08:00', '22:00'], ['08:00', '22:00'], ['08:00', '20:00']];
const WEEK_7_23: Store['hours'] = [['07:00', '21:00'], ['07:00', '23:00'], ['07:00', '23:00'], ['07:00', '23:00'], ['07:00', '23:00'], ['07:00', '23:00'], ['07:00', '23:00']];
const WEEK_BAIRRO: Store['hours'] = [null, ['07:30', '20:00'], ['07:30', '20:00'], ['07:30', '20:00'], ['07:30', '20:00'], ['07:30', '20:00'], ['07:30', '18:00']];

export const STORES: Store[] = [
  { id: 'st-01', cnpj: '11.111.111/0001-01', name: 'Super Farol Centro', chain: 'Super Farol', sector: 'centro', address: 'Rua XV de Novembro, 600', position: { lat: -31.7649, lng: -52.3389 }, hours: WEEK_8_22, demo: { priceFactor: 1.04, coverage: 0.97 } },
  { id: 'st-02', cnpj: '11.111.111/0002-82', name: 'Super Farol Três Vendas', chain: 'Super Farol', sector: 'tres-vendas', address: 'Av. Fernando Osório, 3100', position: { lat: -31.7352, lng: -52.3361 }, hours: WEEK_8_22, demo: { priceFactor: 1.02, coverage: 0.95 } },
  { id: 'st-03', cnpj: '22.222.222/0001-02', name: 'Atacarejo Pampa', chain: 'Pampa Atacado', sector: 'tres-vendas', address: 'Av. Ferreira Viana, 1800', position: { lat: -31.7408, lng: -52.3186 }, hours: WEEK_7_23, demo: { priceFactor: 0.9, coverage: 0.85 } },
  { id: 'st-04', cnpj: '33.333.333/0001-03', name: 'Mercado Lagoa', sector: 'laranjal', address: 'Av. Rio Grande do Sul, 400', position: { lat: -31.7633, lng: -52.2342 }, hours: WEEK_BAIRRO, demo: { priceFactor: 1.12, coverage: 0.8 } },
  { id: 'st-05', cnpj: '44.444.444/0001-04', name: 'Rede Charqueada Areal', chain: 'Rede Charqueada', sector: 'areal', address: 'Av. Domingos de Almeida, 2200', position: { lat: -31.7571, lng: -52.3127 }, hours: WEEK_8_22, demo: { priceFactor: 0.97, coverage: 0.93 } },
  { id: 'st-06', cnpj: '44.444.444/0002-85', name: 'Rede Charqueada Fragata', chain: 'Rede Charqueada', sector: 'fragata', address: 'Av. Duque de Caxias, 900', position: { lat: -31.7588, lng: -52.3761 }, hours: WEEK_8_22, demo: { priceFactor: 0.98, coverage: 0.9 } },
  { id: 'st-07', cnpj: '55.555.555/0001-05', name: 'Mercadinho do Porto', sector: 'porto', address: 'Rua Benjamin Constant, 150', position: { lat: -31.7798, lng: -52.3302 }, hours: WEEK_BAIRRO, demo: { priceFactor: 1.08, coverage: 0.7 } },
  { id: 'st-08', cnpj: '66.666.666/0001-06', name: 'Hiper Sul Pelotas', chain: 'Hiper Sul', sector: 'centro', address: 'Av. Bento Gonçalves, 3500', position: { lat: -31.7681, lng: -52.3449 }, hours: WEEK_7_23, demo: { priceFactor: 0.95, coverage: 1 } },
  { id: 'st-09', cnpj: '77.777.777/0001-07', name: 'Armazém Fragata', sector: 'fragata', address: 'Rua Alm. Barroso, 2800', position: { lat: -31.7612, lng: -52.3824 }, hours: WEEK_BAIRRO, demo: { priceFactor: 1.06, coverage: 0.75 } },
  { id: 'st-10', cnpj: '22.222.222/0002-83', name: 'Atacarejo Pampa Areal', chain: 'Pampa Atacado', sector: 'areal', address: 'Av. Adolfo Fetter, 1200', position: { lat: -31.7535, lng: -52.2981 }, hours: WEEK_7_23, demo: { priceFactor: 0.91, coverage: 0.82 } },
];

const storeById = new Map(STORES.map((s) => [s.id, s]));

/** Mercados aprendidos nas notas do usuário (CNPJ que não está na base). */
let learnedStores: Store[] = [];
let learnedStoreById = new Map<string, Store>();

export function registerLearnedStores(stores: Store[]) {
  learnedStores = stores.filter((s) => !storeById.has(s.id));
  learnedStoreById = new Map(learnedStores.map((s) => [s.id, s]));
}

export function allStores(): Store[] {
  return learnedStores.length ? [...STORES, ...learnedStores] : STORES;
}

export function getStore(id: string): Store | undefined {
  return storeById.get(id) ?? learnedStoreById.get(id);
}

const onlyDigits = (cnpj: string) => cnpj.replace(/[^0-9A-Z]/gi, '').toUpperCase();

export function findStoreByCnpj(cnpj: string): Store | undefined {
  const target = onlyDigits(cnpj);
  return allStores().find((s) => onlyDigits(s.cnpj) === target);
}

export function cnpjRoot(cnpj: string): string {
  return onlyDigits(cnpj).slice(0, 8);
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** A loja está aberta neste momento? */
export function isStoreOpen(store: Store, at: Date = new Date()): boolean {
  // Horário desconhecido: não excluímos o mercado.
  if (!store.hours) return true;
  const today = store.hours[at.getDay()];
  if (!today) return false;
  const now = at.getHours() * 60 + at.getMinutes();
  return now >= toMinutes(today[0]) && now < toMinutes(today[1]);
}

export function todayHoursLabel(store: Store, at: Date = new Date()): string {
  if (!store.hours) return 'horário não informado';
  const today = store.hours[at.getDay()];
  return today ? `${today[0]}–${today[1]}` : 'Fechado hoje';
}
