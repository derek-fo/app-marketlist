import { useMemo } from 'react';
import { useAppSession } from '@/context/AppSessionContext';
import { useShopping } from '@/context/ShoppingContext';
import { compareBasket, type CompareResult } from '@/domain/compare';
import { useOrigin } from '@/context/LocationContext';
import type { ShoppingList } from '@/domain/lists';
import { allStores } from '@/domain/stores';

/** Opções de comparação: origem (GPS ou bairro) + configurações. */
export function useCompareOptions() {
  const { settings } = useAppSession();
  const { position } = useOrigin();
  return useMemo(
    () => ({
      origin: position,
      radiusKm: settings.searchRadiusKm,
      onlyOpenStores: settings.onlyOpenStores,
      sortPriority: settings.sortPriority,
    }),
    [position, settings.searchRadiusKm, settings.onlyOpenStores, settings.sortPriority]
  );
}

export function useBasketComparison(list: ShoppingList | undefined): CompareResult | undefined {
  const { priceIndex } = useShopping();
  const options = useCompareOptions();
  return useMemo(
    () => (list ? compareBasket(list, allStores(), priceIndex, options) : undefined),
    [list, priceIndex, options]
  );
}
