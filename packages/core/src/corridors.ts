/** Launch corridor: US to Trinidad and Tobago. Add corridors here as they open. */
export const AIRPORTS = {
  MIA: { city: 'Miami', country: 'US' },
  JFK: { city: 'New York', country: 'US' },
  EWR: { city: 'Newark', country: 'US' },
  POS: { city: 'Port of Spain', country: 'TT' },
} as const;
export type AirportCode = keyof typeof AIRPORTS;

export const CORRIDORS: ReadonlyArray<{ origin: AirportCode; destination: AirportCode }> = [
  { origin: 'MIA', destination: 'POS' },
  { origin: 'JFK', destination: 'POS' },
  { origin: 'EWR', destination: 'POS' },
];

export const isOpenCorridor = (origin: string, destination: string) =>
  CORRIDORS.some((c) => c.origin === origin && c.destination === destination);

/**
 * Items that may never be carried, on any corridor. Shown to buyers when posting and to
 * travellers before accepting. Destination-specific rules get added per corridor.
 */
export const PROHIBITED_ITEMS = [
  'Cash, gift cards or bearer instruments',
  'Prescription or controlled medicines',
  'Weapons, ammunition or replicas',
  'Spare lithium batteries above airline limits',
  'Alcohol and tobacco',
  'Food, plants, seeds or animal products',
  'Counterfeit or branded goods without a receipt',
  'Sealed packages the traveller cannot inspect',
] as const;

export const ITEM_CATEGORIES = [
  'Electronics',
  'Clothing and shoes',
  'Beauty and health',
  'Accessories',
  'Home and kitchen',
  'Books and media',
  'Toys and baby',
  'Other',
] as const;
