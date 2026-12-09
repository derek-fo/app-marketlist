import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppSession } from './AppSessionContext';
import type { PriceIndex, PriceObservation } from '@/domain/prices';
import {
  MAX_TRIP_HISTORY,
  TripRuleError,
  finishTrip,
  markMissing,
  resetLine,
  setBudget,
  takeLine,
  type ShoppingTrip,
} from '@/domain/trip';

interface TripData {
  active?: ShoppingTrip;
  history: ShoppingTrip[];
  /** Preços de gôndola confirmados nas compras finalizadas. */
  observations: PriceObservation[];
}

const EMPTY: TripData = { history: [], observations: [] };

type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };

interface TripContextValue extends TripData {
  ready: boolean;
  getTrip: (id: string) => ShoppingTrip | undefined;
  /** Abre a compra (falha se já houver outra ativa). */
  begin: (trip: ShoppingTrip) => Result;
  take: (lineId: string, shelfPrice?: number) => Result;
  missing: (lineId: string) => Result;
  reset: (lineId: string) => Result;
  budget: (value: number | undefined) => Result;
  /** Finaliza; devolve a compra gravada e os itens a marcar na lista. */
  finish: (index: PriceIndex) => Result<{ trip: ShoppingTrip; checkedItemIds: string[] }>;
  cancel: () => void;
  removeTrip: (id: string) => void;
}

const TripContext = createContext<TripContextValue | null>(null);
const storageKey = (userKey: string) => `@radar053:trips_v1:${userKey}`;

function run<T>(fn: () => T): Result<T> {
  try {
    return { ok: true, value: fn() };
  } catch (err) {
    if (err instanceof TripRuleError) return { ok: false, error: err.message };
    throw err;
  }
}

export function TripProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAppSession();
  const userKey = user ? user.email : null;
  const [store, setStore] = useState<{ key: string | null; data: TripData }>({ key: null, data: EMPTY });
  const ready = userKey !== null && store.key === userKey;
  const data = ready ? store.data : EMPTY;
  const dataRef = useRef<TripData>(EMPTY);

  useEffect(() => {
    dataRef.current = EMPTY;
    if (!userKey) return;
    let mounted = true;
    AsyncStorage.getItem(storageKey(userKey))
      .then((raw) => (raw ? { ...EMPTY, ...(JSON.parse(raw) as TripData) } : EMPTY))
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
    (next: TripData) => {
      dataRef.current = next;
      setStore({ key: userKey, data: next });
      if (userKey) AsyncStorage.setItem(storageKey(userKey), JSON.stringify(next)).catch(() => {});
    },
    [userKey]
  );

  const value = useMemo<TripContextValue>(() => {
    const updateActive = (fn: (t: ShoppingTrip) => ShoppingTrip) =>
      run(() => {
        const cur = dataRef.current;
        if (!cur.active) throw new TripRuleError('Nenhuma compra em andamento.');
        commit({ ...cur, active: fn(cur.active) });
      });

    return {
      ...data,
      ready,
      getTrip: (id) => (data.active?.id === id ? data.active : data.history.find((t) => t.id === id)),
      begin: (trip) =>
        run(() => {
          const cur = dataRef.current;
          if (cur.active) {
            throw new TripRuleError(`Já existe uma compra em andamento (${cur.active.listName} • ${cur.active.storeName}). Finalize ou cancele antes.`);
          }
          commit({ ...cur, active: trip });
        }),
      take: (lineId, shelfPrice) => updateActive((t) => takeLine(t, lineId, shelfPrice)),
      missing: (lineId) => updateActive((t) => markMissing(t, lineId)),
      reset: (lineId) => updateActive((t) => resetLine(t, lineId)),
      budget: (v) => updateActive((t) => setBudget(t, v)),
      finish: (index) =>
        run(() => {
          const cur = dataRef.current;
          if (!cur.active) throw new TripRuleError('Nenhuma compra em andamento.');
          const result = finishTrip(cur.active, index);
          const history = [result.trip, ...cur.history];
          const kept = history.slice(0, MAX_TRIP_HISTORY);
          // Compras que saem do histórico mantêm os preços na base (já são dados do mercado).
          commit({ active: undefined, history: kept, observations: [...cur.observations, ...result.observations] });
          return { trip: result.trip, checkedItemIds: result.checkedItemIds };
        }),
      cancel: () => commit({ ...dataRef.current, active: undefined }),
      removeTrip: (id) => {
        const cur = dataRef.current;
        commit({
          ...cur,
          history: cur.history.filter((t) => t.id !== id),
          observations: cur.observations.filter((o) => !o.id.startsWith(`man-${id}-`)),
        });
      },
    };
  }, [data, ready, commit]);

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTrip() {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error('useTrip must be used inside TripProvider');
  return ctx;
}
