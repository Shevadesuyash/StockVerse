import { createRng } from './random';
import { getDayDate } from '../demo/simulator';
import type { DemoSeed, DemoSku } from '../demo/types';

export interface ForecastPoint {
  date: string;
  demand: number;
  low: number;
  high: number;
}

export function forecastSku(seed: DemoSeed, sku: DemoSku, startDay: number, horizon = 14): ForecastPoint[] {
  return Array.from({ length: horizon }, (_, index) => {
    const day = startDay + index + 1;
    const date = new Date(`${getDayDate(seed, day)}T00:00:00.000Z`);
    const weekly = [0.84, 0.88, 0.96, 1.02, 1.12, 1.28, 1.18][date.getUTCDay()];
    const rng = createRng(`${seed.seed}:${sku.id}:forecast:${day}`);
    const promo = rng() < 0.08 ? 1.45 : 1;
    const demand = Number((sku.baseDailyDemand * weekly * promo).toFixed(1));
    return { date: date.toISOString().slice(5, 10), demand, low: Math.max(0, Number((demand * 0.7).toFixed(1))), high: Number((demand * 1.35).toFixed(1)) };
  });
}

export function averageDemand(seed: DemoSeed, sku: DemoSku, storeId: string, day: number, length = 7): number {
  const records = seed.salesHistory.filter((item) => item.storeId === storeId && item.sku === sku.id && item.ds <= getDayDate(seed, day)).slice(-length);
  if (records.length === 0) return sku.baseDailyDemand;
  return records.reduce((total, item) => total + item.y, 0) / records.length;
}
