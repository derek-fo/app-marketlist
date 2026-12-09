import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppSession } from './AppSessionContext';
import { useNfce } from './NfceContext';
import { useTrip } from './TripContext';
import { useOrigin } from './LocationContext';
import {
  ListRuleError,
  addItem as addItemRule,
  clearChecked as clearCheckedRule,
  createList as createListRule,
  duplicateList as duplicateListRule,
  removeItem as removeItemRule,
  stepItemQty,
  toggleItem as toggleItemRule,
  validateListName,
  type AddItemInput,
  type ShoppingList,
} from '@/domain/lists';
import { buildDemoObservations, buildPriceIndex, type PriceIndex, type PriceObservation } from '@/domain/prices';
import { computeAlerts, type PriceAlert } from '@/domain/alerts';
import { allStores } from '@/domain/stores';

type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };

interface ShoppingContextValue {
  ready: boolean;
  lists: ShoppingList[];
  getList: (id: string) => ShoppingList | undefined;
  createList: (name: string) => Result<ShoppingList>;
  renameList: (id: string, name: string) => Result;
  duplicateList: (id: string) => Result<ShoppingList>;
  deleteList: (id: string) => void;
  addItem: (listId: string, input: AddItemInput) => Result;
  stepQty: (listId: string, itemId: string, direction: 1 | -1) => void;
  toggleItem: (listId: string, itemId: string) => void;
  removeItem: (listId: string, itemId: string) => void;
  clearChecked: (listId: string) => void;
  /** Marca vários itens como comprados (fim do Modo Mercado). */
  checkItems: (listId: string, itemIds: string[]) => void;
  observations: PriceObservation[];
  priceIndex: PriceIndex;
  /** Alertas de preço ativos (vazio se a configuração estiver desligada). */
  alerts: PriceAlert[];
  dismissAlert: (id: string) => void;
}

const ShoppingContext = createContext<ShoppingContextValue | null>(null);

const storageKey = (userKey: string) => `@radar053:lists_v1:${userKey}`;
const alertsKey = (userKey: string) => `@radar053:alerts_dismissed_v1:${userKey}`;

function run<T>(fn: () => T): Result<T> {
  try {
    return { ok: true, value: fn() };
  } catch (err) {
    if (err instanceof ListRuleError) return { ok: false, error: err.message };
    throw err;
  }
}

export function ShoppingProvider({ children }: { children: React.ReactNode }) {
  const { user, settings } = useAppSession();
  const { position: origin } = useOrigin();
  const userKey = user ? user.email : null;
  // Listas guardadas junto com a conta a que pertencem: ao trocar de usuário,
  // nada da conta anterior aparece enquanto a nova carrega.
  const [store, setStore] = useState<{ key: string | null; lists: ShoppingList[] }>({ key: null, lists: [] });
  const ready = userKey !== null && store.key === userKey;
  const lists = useMemo(() => (ready ? store.lists : []), [ready, store.lists]);
  // Cópia síncrona para as ações (várias ações seguidas no mesmo frame).
  const listsRef = useRef<ShoppingList[]>([]);

  // Carrega as listas do usuário logado (cada conta tem as suas).
  useEffect(() => {
    listsRef.current = [];
    if (!userKey) return;
    let mounted = true;
    AsyncStorage.getItem(storageKey(userKey))
      .then((raw) => (raw ? (JSON.parse(raw) as ShoppingList[]) : []))
      .catch(() => [] as ShoppingList[])
      .then((parsed) => {
        if (!mounted) return;
        listsRef.current = parsed;
        setStore({ key: userKey, lists: parsed });
      });
    return () => {
      mounted = false;
    };
  }, [userKey]);

  const commit = useCallback(
    (next: ShoppingList[]) => {
      listsRef.current = next;
      setStore({ key: userKey, lists: next });
      if (userKey) AsyncStorage.setItem(storageKey(userKey), JSON.stringify(next)).catch(() => {});
    },
    [userKey]
  );

  const updateOne = useCallback(
    (id: string, fn: (list: ShoppingList) => ShoppingList) => {
      commit(listsRef.current.map((l) => (l.id === id ? fn(l) : l)));
    },
    [commit]
  );

  // Base de preços: demonstração (gerada uma vez) + preços reais das notas lidas.
  // + preços de gôndola confirmados no Modo Mercado.
  const nfce = useNfce();
  const trip = useTrip();
  const demoObservations = useMemo(() => buildDemoObservations(), []);
  const observations = useMemo(
    () =>
      nfce.observations.length || trip.observations.length
        ? [...demoObservations, ...nfce.observations, ...trip.observations]
        : demoObservations,
    [demoObservations, nfce.observations, trip.observations]
  );
  const priceIndex = useMemo(
    () => buildPriceIndex(observations, settings.maxPriceAgeDays),
    [observations, settings.maxPriceAgeDays]
  );

  // Alertas dispensados (por conta). Ids estáveis: preço novo gera alerta novo.
  const [dismissed, setDismissed] = useState<{ key: string | null; ids: string[] }>({ key: null, ids: [] });
  useEffect(() => {
    if (!userKey) return;
    let mounted = true;
    AsyncStorage.getItem(alertsKey(userKey))
      .then((raw) => (raw ? (JSON.parse(raw) as string[]) : []))
      .catch(() => [] as string[])
      .then((ids) => mounted && setDismissed({ key: userKey, ids }));
    return () => {
      mounted = false;
    };
  }, [userKey]);
  const dismissedIds = useMemo(
    () => new Set(dismissed.key === userKey ? dismissed.ids : []),
    [dismissed, userKey]
  );
  const dismissAlert = useCallback(
    (id: string) => {
      setDismissed((cur) => {
        // Guarda só os últimos 200 ids para não crescer sem limite.
        const ids = [...cur.ids.filter((x) => x !== id), id].slice(-200);
        if (userKey) AsyncStorage.setItem(alertsKey(userKey), JSON.stringify(ids)).catch(() => {});
        return { key: userKey, ids };
      });
    },
    [userKey]
  );

  const alerts = useMemo(() => {
    if (!settings.priceDropAlerts || !ready) return [];
    return computeAlerts(
      lists,
      allStores(),
      observations,
      priceIndex,
      origin,
      settings.searchRadiusKm
    ).filter((a) => !dismissedIds.has(a.id));
  }, [settings.priceDropAlerts, settings.searchRadiusKm, ready, lists, observations, priceIndex, origin, dismissedIds]);

  const value = useMemo<ShoppingContextValue>(
    () => ({
      ready,
      lists,
      getList: (id) => lists.find((l) => l.id === id),
      createList: (name) =>
        run(() => {
          const list = createListRule(name, listsRef.current);
          commit([list, ...listsRef.current]);
          return list;
        }),
      renameList: (id, name) =>
        run(() => {
          const clean = validateListName(name);
          updateOne(id, (l) => ({ ...l, name: clean, updatedAt: new Date().toISOString() }));
        }),
      duplicateList: (id) =>
        run(() => {
          const source = listsRef.current.find((l) => l.id === id);
          if (!source) throw new ListRuleError('Lista não encontrada.');
          const copy = duplicateListRule(source, listsRef.current);
          commit([copy, ...listsRef.current]);
          return copy;
        }),
      deleteList: (id) => commit(listsRef.current.filter((l) => l.id !== id)),
      addItem: (listId, input) =>
        run(() => {
          const list = listsRef.current.find((l) => l.id === listId);
          if (!list) throw new ListRuleError('Lista não encontrada.');
          const next = addItemRule(list, input);
          updateOne(listId, () => next);
        }),
      stepQty: (listId, itemId, direction) => updateOne(listId, (l) => stepItemQty(l, itemId, direction)),
      toggleItem: (listId, itemId) => updateOne(listId, (l) => toggleItemRule(l, itemId)),
      removeItem: (listId, itemId) => updateOne(listId, (l) => removeItemRule(l, itemId)),
      clearChecked: (listId) => updateOne(listId, clearCheckedRule),
      checkItems: (listId, itemIds) => {
        const ids = new Set(itemIds);
        updateOne(listId, (l) => ({
          ...l,
          items: l.items.map((i) => (ids.has(i.id) ? { ...i, checked: true } : i)),
          updatedAt: new Date().toISOString(),
        }));
      },
      observations,
      priceIndex,
      alerts,
      dismissAlert,
    }),
    [ready, lists, commit, updateOne, observations, priceIndex, alerts, dismissAlert]
  );

  return <ShoppingContext.Provider value={value}>{children}</ShoppingContext.Provider>;
}

export function useShopping() {
  const ctx = useContext(ShoppingContext);
  if (!ctx) throw new Error('useShopping must be used inside ShoppingProvider');
  return ctx;
}
