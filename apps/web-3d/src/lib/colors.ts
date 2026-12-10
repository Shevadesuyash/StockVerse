export type StockStatus = 'healthy' | 'low' | 'critical' | 'overstock';

export const STOCK_COLORS: Record<StockStatus, string> = {
  healthy: '#3DDC97',
  low: '#FFC857',
  critical: '#FF5A5F',
  overstock: '#4EA8DE',
};

export function getStockStatus(onHand: number, capacity: number, dailyDemand: number): StockStatus {
  const daysOfCover = dailyDemand <= 0 ? Number.POSITIVE_INFINITY : onHand / dailyDemand;
  if (onHand <= 0 || daysOfCover <= 2) return 'critical';
  if (daysOfCover <= 7) return 'low';
  if (onHand / Math.max(1, capacity) >= 0.9) return 'overstock';
  return 'healthy';
}

export function getDemandHeatColor(intensity: number): string {
  const clamped = Math.min(1, Math.max(0, intensity));
  const red = Math.round(55 + 200 * clamped);
  const green = Math.round(191 - 100 * clamped);
  const blue = Math.round(151 - 90 * clamped);
  return `#${red.toString(16).padStart(2, '0')}${green.toString(16).padStart(2, '0')}${blue.toString(16).padStart(2, '0')}`;
}
