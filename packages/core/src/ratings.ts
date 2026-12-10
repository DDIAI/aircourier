/**
 * Bayesian average: pulls ratings with few reviews toward the platform mean so that a single
 * 5-star review does not outrank forty 4.8s.
 *   score = (C * m + sum) / (C + n)
 */
export function bayesianRating(sum: number, count: number, platformMean = 4.5, confidence = 5): number {
  if (count < 0 || sum < 0) throw new RangeError('sum and count must be non-negative');
  return (confidence * platformMean + sum) / (confidence + count);
}

/** Public display: hide the number until there are enough reviews to mean something. */
export function displayRating(sum: number, count: number): { stars: number | null; count: number } {
  return { stars: count >= 3 ? Math.round((sum / count) * 10) / 10 : null, count };
}
