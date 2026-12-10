import { createRng } from '../lib/random';
import { RETAIL_CATEGORIES, type DemoSeed, type DemoSku, type ProductShape, type RetailCategory } from './types';

export const DEFAULT_DEMO_SEED = 20261024;
export const DEMO_START_DATE = '2026-01-01';
export const DEMO_DAYS = 60;
export const STORE_COUNT = 3;
export const SKU_COUNT = 80;
export const STOCK_CAPACITY = 24;

const productsByCategory: Record<RetailCategory, string[]> = {
  Produce: ['Honeycrisp Apples', 'Baby Spinach', 'Avocado', 'Blueberries', 'Roma Tomatoes', 'Carrots', 'Mandarins', 'Sweet Corn', 'Lemons', 'Cucumbers'],
  Dairy: ['Whole Milk', 'Greek Yogurt', 'Salted Butter', 'Cheddar Block', 'Oat Milk', 'Free Range Eggs', 'Cottage Cheese', 'Cream Cheese', 'Vanilla Kefir', 'Heavy Cream'],
  Bakery: ['Sourdough Loaf', 'Blueberry Muffins', 'Croissants', 'Whole Wheat Bread', 'Cinnamon Rolls', 'Bagels', 'Brioche Buns', 'Pita Bread', 'Banana Bread', 'Dinner Rolls'],
  Pantry: ['Jasmine Rice', 'Olive Oil', 'Penne Pasta', 'Black Beans', 'Tomato Sauce', 'Rolled Oats', 'Almond Butter', 'Coconut Milk', 'Quinoa', 'Sea Salt'],
  Beverages: ['Sparkling Water', 'Cold Brew Coffee', 'Orange Juice', 'Green Tea', 'Ginger Ale', 'Lemonade', 'Coconut Water', 'Iced Matcha', 'Root Beer', 'Apple Cider'],
  Household: ['Dish Soap', 'Paper Towels', 'Laundry Pods', 'Glass Cleaner', 'Trash Bags', 'Sponges', 'Hand Soap', 'Tissues', 'Foil Wrap', 'Surface Wipes'],
  Snacks: ['Sea Salt Chips', 'Dark Chocolate', 'Trail Mix', 'Pretzel Bites', 'Granola Bars', 'Popcorn', 'Cashews', 'Fruit Gummies', 'Rice Crackers', 'Pita Chips'],
  'Personal Care': ['Daily Shampoo', 'Mineral Sunscreen', 'Toothpaste', 'Body Lotion', 'Floss Picks', 'Hand Cream', 'Face Wash', 'Cotton Rounds', 'Lip Balm', 'Deodorant'],
};

const categoryColors: Record<RetailCategory, string> = {
  Produce: '#77B255', Dairy: '#F5E6C8', Bakery: '#D59A5B', Pantry: '#C88A63',
  Beverages: '#5C9EA8', Household: '#A5A6CE', Snacks: '#D98957', 'Personal Care': '#C47D9B',
};

const stores = [
  { id: 'store-north', name: 'North Market', city: 'Seattle', position: [-122.332, 47.606] as [number, number] },
  { id: 'store-central', name: 'Central Market', city: 'Portland', position: [-122.676, 45.523] as [number, number] },
  { id: 'store-south', name: 'South Market', city: 'San Francisco', position: [-122.419, 37.775] as [number, number] },
];

export function createDemoSeed(seed: number | string = DEFAULT_DEMO_SEED): DemoSeed {
  const rng = createRng(seed);
  const skus: DemoSku[] = Array.from({ length: SKU_COUNT }, (_, index) => {
    const category = RETAIL_CATEGORIES[index % RETAIL_CATEGORIES.length];
    const names = productsByCategory[category];
    const productName = names[Math.floor(index / RETAIL_CATEGORIES.length) % names.length];
    const shapes: ProductShape[] = ['box', 'can', 'bottle'];
    return {
      id: `SKU-${String(index + 1).padStart(3, '0')}`,
      name: productName,
      brand: ['Field & Found', 'Northstar', 'Good Day', 'Market House'][index % 4],
      category,
      shape: shapes[index % shapes.length],
      unitPrice: Number((1.49 + rng() * 9.5).toFixed(2)),
      baseDailyDemand: Number((1.2 + rng() * 4.8).toFixed(2)),
      capacity: STOCK_CAPACITY,
      color: categoryColors[category],
    };
  });

  const salesHistory: DemoSeed['salesHistory'] = [];
  const initialStock: DemoSeed['initialStock'] = [];
  for (const store of stores) {
    for (const sku of skus) {
      const onHand = Math.max(4, Math.floor(STOCK_CAPACITY * (0.42 + rng() * 0.58)));
      initialStock.push({ storeId: store.id, sku: sku.id, onHand, reserved: 0, available: onHand, capacity: sku.capacity });
      for (let day = 0; day < DEMO_DAYS; day += 1) {
        const date = new Date(`${DEMO_START_DATE}T00:00:00.000Z`);
        date.setUTCDate(date.getUTCDate() + day);
        const promo = rng() < 0.055;
        const weeklySeasonality = [0.84, 0.88, 0.96, 1.02, 1.12, 1.28, 1.18][date.getUTCDay()];
        const promoMultiplier = promo ? 1.65 : 1;
        const noise = 0.82 + rng() * 0.36;
        const y = Math.max(0, Math.round(sku.baseDailyDemand * weeklySeasonality * promoMultiplier * noise));
        salesHistory.push({
          unique_id: `${store.id}:${sku.id}`,
          storeId: store.id,
          sku: sku.id,
          ds: date.toISOString().slice(0, 10),
          y,
          promo,
        });
      }
    }
  }

  return {
    seed,
    startDate: DEMO_START_DATE,
    hub: { id: 'hub-west', name: 'West Coast Distribution Hub', position: [-122.42, 42.8] },
    stores,
    skus,
    salesHistory,
    initialStock,
  };
}

export const DEMO_SEED = createDemoSeed();
