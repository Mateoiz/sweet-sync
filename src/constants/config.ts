import type { CategoryFilter } from '../types';

// Store hours (minutes since midnight, device local time)
export const OPEN_MIN = 7 * 60; // 7:00 AM
export const CLOSE_MIN = 22 * 60; // 10:00 PM
export const CLOSING_SOON_MIN = 30;

// 1 = real time. Set to 10 while testing to make orders finish 10x faster.
export const DEMO_SPEED = 1;

// Prep time: base + per drink, capped
export const PREP_BASE_MIN = 5;
export const PREP_PER_DRINK_MIN = 2;
export const PREP_MAX_MIN = 25;

export const LARGE_UPCHARGE = 25;

export const SIZES = ['Regular', 'Large'] as const;
export const SUGARS = ['0%', '50%', '100%'] as const;
export const CATEGORIES: readonly CategoryFilter[] = [
  'All',
  'Bottled Beverages',
  'Espresso Based Drinks (Iced)',
  'Espresso Based Drinks (Hot)',
  'Milk Based Drinks (Iced)',
  'Lemonade Series',
  'Toast and Treasures',
];

export const GEOFENCE: {
  latitude: number;
  longitude: number;
  radiusM: number;       // Inner arrival ring (100m)
  orderRadiusM: number;  // Outer pickup availability ring (3km / 5km)
} = {
  latitude: 14.670550,   // Exact Sweet Brew Malabon pin
  longitude: 120.999231,
  radiusM: 100,
  orderRadiusM: 3000,
};

export const STORE = {
  name: 'Sweet Brew Malabon',
  address: '82 Victoneta Ave, Potrero, Malabon, 1475 Metro Manila',
};
// Categories that earn the food rate (10 pts instead of 5)
export const FOOD_CATEGORIES: readonly string[] = ['Toast and Treasures'];

export interface Branch {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  orderable: boolean; // false = listed as "Coming soon"
}

export const BRANCHES: readonly Branch[] = [
  {
    id: 'malabon',
    name: STORE.name,
    address: STORE.address,
    latitude: GEOFENCE.latitude,
    longitude: GEOFENCE.longitude,
    orderable: true,
  },
  // Add your other branches here, e.g. Bulacan, with orderable: false until online pickup is set up for them.
];