import { z } from 'zod';
import { ITEM_CATEGORIES, isOpenCorridor } from './corridors.ts';
import { LIMITS } from './limits.ts';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const createTripSchema = z
  .object({
    origin: z.string().length(3),
    destination: z.string().length(3),
    departsOn: isoDate,
    arrivesOn: isoDate,
    capacityKg: z.number().positive().max(46),
    travellerFeeCents: z.number().int().min(500).max(50_000),
  })
  .refine((t) => isOpenCorridor(t.origin, t.destination), { message: 'This route is not open yet', path: ['destination'] })
  .refine((t) => t.arrivesOn >= t.departsOn, { message: 'Arrival must be on or after departure', path: ['arrivesOn'] });
export type CreateTripInput = z.infer<typeof createTripSchema>;

export const createRequestSchema = z
  .object({
    origin: z.string().length(3),
    destination: z.string().length(3),
    itemName: z.string().min(2).max(120),
    productUrl: z.url({ protocol: /^https$/ }).optional(),
    category: z.enum(ITEM_CATEGORIES),
    itemValueCents: z.number().int().positive().max(LIMITS.maxItemValue),
    weightKg: z.number().positive().max(LIMITS.maxItemWeightKg),
    neededBy: isoDate.nullable(),
    maxTravellerFeeCents: z.number().int().positive().optional(),
    acceptsProhibitedItemsRules: z.literal(true),
  })
  .refine((r) => isOpenCorridor(r.origin, r.destination), { message: 'This route is not open yet', path: ['destination'] });
export type CreateRequestInput = z.infer<typeof createRequestSchema>;

/** Traveller's checklist on receiving the item; stored server-side with photos. */
export const receiveItemSchema = z.object({
  inspectedContents: z.literal(true),
  matchesReceipt: z.literal(true),
  noProhibitedItems: z.literal(true),
  willDeclareAtCustoms: z.literal(true),
  photoPaths: z.array(z.string()).min(1),
});

export const reviewSchema = z.object({
  orderId: z.uuid(),
  stars: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});
