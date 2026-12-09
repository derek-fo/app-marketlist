import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppSession } from './AppSessionContext';
import { registerLearnedProducts, type Product } from '@/domain/catalog';
import type { PriceObservation } from '@/domain/prices';
import { receiptStats, type IngestResult, type Receipt } from '@/domain/nfce/receipts';
import { registerLearnedStores, type Store } from '@/domain/stores';

interface NfceData {
  receipts: Receipt[];
  observations: PriceObservation[];
  products: Product[];
  stores: Store[];
  attempts: { accepted: number; rejected: number };
}

const EMPTY: NfceData = { receipts: [], observations: [], products: [], stores: [], attempts: { accepted: 0, rejected: 0 } };

interface NfceContextValue extends NfceData {
  ready: boolean;
  stats: ReturnType<typeof receiptStats>;
  getReceipt: (chave: string) => Receipt | undefined;
  /** Grava nota aceita: preços, produtos e mercado aprendidos. */
  ingest: (result: IngestResult) => void;
  /** Leitura recusada por regra (conta contra a confiabilidade). */
  recordRejection: () => void;
  removeReceipt: (chave: string) => void;
}

const NfceContext = createContext<NfceContextValue | null>(null);
const storageKey = (userKey: string) => `@radar053:nfce_v1:${userKey}`;

export function NfceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAppSession();
  const userKey = user ? user.email : null;
  const [store, setStore] = useState<{ key: string | null; data: NfceData }>({ key: null, data: EMPTY });
  const ready = userKey !== null && store.key === userKey;
  const data = ready ? store.data : EMPTY;
  const dataRef = useRef<NfceData>(EMPTY);

  useEffect(() => {
    dataRef.current = EMPTY;
    if (!userKey) return;
    let mounted = true;
    AsyncStorage.getItem(storageKey(userKey))
      .then((raw) => (raw ? { ...EMPTY, ...(JSON.parse(raw) as NfceData) } : EMPTY))
      .catch(() => EMPTY)
      .then((loaded) => {
        if (!mounted) return;
        dataRef.current = loaded;
        setStore({ key: userKey, data: loaded });
      });
    return () => {
      mounted = false;
    };
  }, [userKey]);

  const commit = useCallback(
    (next: NfceData) => {
      dataRef.current = next;
      setStore({ key: userKey, data: next });
      if (userKey) AsyncStorage.setItem(storageKey(userKey), JSON.stringify(next)).catch(() => {});
    },
    [userKey]
  );

  // Produtos e mercados aprendidos entram no catálogo antes de os filhos renderizarem.
  useMemo(() => registerLearnedProducts(data.products), [data.products]);
  useMemo(() => registerLearnedStores(data.stores), [data.stores]);

  const value = useMemo<NfceContextValue>(() => {
    const ingest = (result: IngestResult) => {
      const cur = dataRef.current;
      const productIds = new Set(result.products.map((p) => p.id));
      commit({
        receipts: [result.receipt, ...cur.receipts],
        observations: [...cur.observations, ...result.observations],
        products: [...cur.products.filter((p) => !productIds.has(p.id)), ...result.products],
        stores: result.store ? [...cur.stores.filter((s) => s.id !== result.store!.id), result.store] : cur.stores,
        attempts: { ...cur.attempts, accepted: cur.attempts.accepted + 1 },
      });
    };
    return {
      ...data,
      ready,
      stats: receiptStats(data.receipts, data.attempts),
      getReceipt: (chave) => data.receipts.find((r) => r.chave === chave),
      ingest,
      recordRejection: () => {
        const cur = dataRef.current;
        commit({ ...cur, attempts: { ...cur.attempts, rejected: cur.attempts.rejected + 1 } });
      },
      removeReceipt: (chave) => {
        const cur = dataRef.current;
        const receipts = cur.receipts.filter((r) => r.chave !== chave);
        // Produtos/mercados aprendidos que só esta nota usava saem junto.
        const usedProducts = new Set(receipts.flatMap((r) => r.lines.map((l) => l.productId)));
        const usedStores = new Set(receipts.map((r) => r.storeId));
        commit({
          ...cur,
          receipts,
          observations: cur.observations.filter((o) => !o.id.startsWith(`nfce-${chave}-`)),
          products: cur.products.filter((p) => usedProducts.has(p.id)),
          stores: cur.stores.filter((s) => usedStores.has(s.id)),
          // Nota excluída deixa de contar como leitura aceita.
          attempts: { ...cur.attempts, accepted: Math.max(0, cur.attempts.accepted - 1) },
        });
      },
    };
  }, [data, ready, commit]);

  return <NfceContext.Provider value={value}>{children}</NfceContext.Provider>;
}

export function useNfce() {
  const ctx = useContext(NfceContext);
  if (!ctx) throw new Error('useNfce must be used inside NfceProvider');
  return ctx;
}
