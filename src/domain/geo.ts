import { PELOTAS_SECTORS, PelotasSectorId } from '@/theme/tokens';

export interface LatLng {
  lat: number;
  lng: number;
}

/** Distância em linha reta (haversine), em km. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Centro do bairro cadastrado no perfil (origem padrão, sem GPS). */
export function sectorPosition(sectorId: PelotasSectorId | undefined): LatLng {
  const sector = PELOTAS_SECTORS.find((s) => s.id === sectorId) ?? PELOTAS_SECTORS[0];
  const [lat, lng] = sector.coords.split(',').map((v) => Number(v.trim()));
  return { lat, lng };
}

export function formatKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace('.', ',')} km`;
}

// ---------- Origem da busca (MOD.06) ----------

/**
 * Regras:
 * - Origem padrão = centro do bairro do perfil. GPS só se o usuário ligar.
 * - Fix de GPS só vale se: precisão até GPS_MAX_ACCURACY_M, idade até
 *   GPS_MAX_AGE_MIN e dentro de PELOTAS_MAX_KM do centro. Fora disso, volta ao
 *   bairro e diz por quê.
 * - Privacidade: a posição fica só na memória (nunca é gravada) e é
 *   arredondada para ~100 m (3 casas decimais) antes de qualquer uso.
 * - A até STORE_ARRIVAL_M de um mercado, o app considera que você está nele.
 */
export const GPS_MAX_ACCURACY_M = 1000;
export const GPS_MAX_AGE_MIN = 15;
export const PELOTAS_MAX_KM = 20;
export const STORE_ARRIVAL_M = 250;

export type OriginMode = 'sector' | 'gps';

export interface GpsFix {
  lat: number;
  lng: number;
  accuracyM: number | null;
  /** epoch ms */
  at: number;
}

export interface Origin {
  position: LatLng;
  source: 'gps' | 'sector';
  /** Por que o GPS não foi usado (quando o modo é GPS). */
  fallbackReason?: string;
}

export const PELOTAS_CENTER: LatLng = sectorPosition('centro');

/** Arredonda para 3 casas (~100 m). */
export function coarsen(pos: LatLng): LatLng {
  return { lat: Math.round(pos.lat * 1000) / 1000, lng: Math.round(pos.lng * 1000) / 1000 };
}

export function gpsFixProblem(fix: GpsFix | undefined, now: number): string | undefined {
  if (!fix) return 'sem posição do GPS ainda';
  if (fix.accuracyM !== null && fix.accuracyM > GPS_MAX_ACCURACY_M) return `precisão baixa (±${Math.round(fix.accuracyM)} m)`;
  if (now - fix.at > GPS_MAX_AGE_MIN * 60_000) return `posição com mais de ${GPS_MAX_AGE_MIN} min`;
  if (distanceKm(fix, PELOTAS_CENTER) > PELOTAS_MAX_KM) return 'você está fora de Pelotas';
  return undefined;
}

export function resolveOrigin(
  mode: OriginMode,
  sectorId: PelotasSectorId | undefined,
  fix: GpsFix | undefined,
  now: number,
  gpsError?: string
): Origin {
  const sector = sectorPosition(sectorId);
  if (mode !== 'gps') return { position: sector, source: 'sector' };
  const problem = gpsError ?? gpsFixProblem(fix, now);
  if (problem || !fix) return { position: sector, source: 'sector', fallbackReason: problem };
  return { position: coarsen(fix), source: 'gps' };
}

/** Bairro cujo centro está mais perto da posição. */
export function nearestSector(pos: LatLng): (typeof PELOTAS_SECTORS)[number] {
  let best: (typeof PELOTAS_SECTORS)[number] = PELOTAS_SECTORS[0];
  let bestKm = Infinity;
  for (const s of PELOTAS_SECTORS) {
    const km = distanceKm(pos, sectorPosition(s.id));
    if (km < bestKm) {
      best = s;
      bestKm = km;
    }
  }
  return best;
}

/** Mercado em que o usuário está (até STORE_ARRIVAL_M), se houver. */
export function storeAt<T extends { position: LatLng }>(pos: LatLng, stores: T[]): T | undefined {
  let best: T | undefined;
  let bestKm = STORE_ARRIVAL_M / 1000;
  for (const s of stores) {
    const km = distanceKm(pos, s.position);
    if (km <= bestKm) {
      best = s;
      bestKm = km;
    }
  }
  return best;
}
