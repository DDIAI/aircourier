import type { Cents } from './money.ts';
import { canAddToTrip } from './limits.ts';
import { bayesianRating } from './ratings.ts';

export interface TripCandidate {
  id: string;
  origin: string; // IATA airport code
  destination: string;
  departsOn: string; // ISO date
  capacityKg: number;
  usedKg: number;
  committedValue: Cents;
  travellerFee: Cents;
  travellerRatingSum: number;
  travellerRatingCount: number;
}

export interface RequestNeeds {
  origin: string;
  destination: string;
  neededBy: string | null; // ISO date
  weightKg: number;
  value: Cents;
  maxTravellerFee?: Cents;
}

const DAY = 86_400_000;

/**
 * Score a trip for a request, 0–100, or null if it can't carry it.
 * Weights: timing 40, rating 30, price 20, spare room 10.
 */
export function scoreTrip(req: RequestNeeds, trip: TripCandidate, today = new Date()): number | null {
  if (trip.origin !== req.origin || trip.destination !== req.destination) return null;
  const departs = Date.parse(trip.departsOn);
  if (departs < today.getTime()) return null;
  if (req.neededBy && departs > Date.parse(req.neededBy)) return null;
  if (!canAddToTrip(trip, { weightKg: req.weightKg, value: req.value }).ok) return null;
  if (req.maxTravellerFee !== undefined && trip.travellerFee > req.maxTravellerFee) return null;

  const daysAway = (departs - today.getTime()) / DAY;
  const timing = Math.max(0, 1 - daysAway / 60); // sooner is better, flat after 60 days
  const rating = (bayesianRating(trip.travellerRatingSum, trip.travellerRatingCount) - 1) / 4;
  const price = req.maxTravellerFee ? 1 - trip.travellerFee / Math.max(req.maxTravellerFee, 1) : 0.5;
  const room = Math.min(1, (trip.capacityKg - trip.usedKg - req.weightKg) / 10);

  return Math.round(100 * (0.4 * timing + 0.3 * rating + 0.2 * price + 0.1 * room));
}

export function rankTrips(req: RequestNeeds, trips: TripCandidate[], today = new Date()) {
  return trips
    .map((trip) => ({ trip, score: scoreTrip(req, trip, today) }))
    .filter((r): r is { trip: TripCandidate; score: number } => r.score !== null)
    .sort((a, b) => b.score - a.score);
}
