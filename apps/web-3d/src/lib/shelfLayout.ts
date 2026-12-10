export interface ShelfPosition {
  x: number;
  y: number;
  z: number;
  aisle: number;
  slot: number;
}

export const SHELVES_PER_AISLE = 10;
export const PRODUCT_ROWS = 4;
export const PRODUCTS_PER_ROW = 6;
export const PRODUCTS_PER_SLOT = PRODUCT_ROWS * PRODUCTS_PER_ROW;

export function getShelfPosition(index: number): ShelfPosition {
  const aisle = Math.floor(index / SHELVES_PER_AISLE);
  const slot = index % SHELVES_PER_AISLE;
  return {
    x: (slot - (SHELVES_PER_AISLE - 1) / 2) * 1.35,
    y: 0.95,
    z: (aisle - 3.5) * 2.05,
    aisle,
    slot,
  };
}

export function getProductPosition(shelfIndex: number, unitIndex: number): [number, number, number] {
  const shelf = getShelfPosition(shelfIndex);
  const row = Math.floor(unitIndex / PRODUCTS_PER_ROW);
  const column = unitIndex % PRODUCTS_PER_ROW;
  return [
    shelf.x + (column - (PRODUCTS_PER_ROW - 1) / 2) * 0.14,
    shelf.y - 0.42 + row * 0.28,
    shelf.z + 0.28,
  ];
}
