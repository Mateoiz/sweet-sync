import type { ViewStyle } from 'react-native';

export const colors = {
  bg: '#F7F3EE',
  card: '#FFFFFF',
  ink: '#2B1B12',
  text: '#3A271C',
  textSoft: '#4E3A2E',
  body: '#6B5748',
  muted: '#8A7666',
  mutedLight: '#B3A292',
  border: '#E9DFD3',

  // Brand: caramel/coffee instead of emerald
  brand: '#8B5A2B',
  brandDark: '#6F4521',
  brandTint: 'rgba(139, 90, 43, 0.12)',
  brandTintSoft: 'rgba(139, 90, 43, 0.08)',

  // Header
  header: '#4B2E1E',
  headerSoft: 'rgba(255, 255, 255, 0.12)',
  onHeader: '#FFFFFF',
  onHeaderMuted: 'rgba(255, 255, 255, 0.65)',
  accent: '#F2C078',

  danger: '#EF4444',
  warn: '#F59E0B',
  warnDark: '#D97706',
  closedBg: '#FEE2E2',
  closedText: '#991B1B',
  closedIcon: '#B91C1C',
  white: '#FFFFFF',
} as const;

export const radius = { sm: 8, md: 12, lg: 16 } as const;

// Bottom padding so the last list item clears the floating navbar
export const NAV_CLEARANCE = 130;
// Shared layout so the navbar and cart bar always stack correctly
export const NAV_HEIGHT = 52;
export const CART_BAR_HEIGHT = 52;
export const NAV_GAP = 10; // space between the navbar and the cart bar
export const navBottom = (insetBottom: number) => Math.max(insetBottom + 8, 20);