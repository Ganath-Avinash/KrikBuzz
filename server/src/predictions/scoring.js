export const BUCKETS = ['0-5', '6-10', '11+'];
export const POINTS_EXACT = 10;
export const POINTS_ADJACENT = 3;

export const bucketOf = (runs) => (runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+');

// 10 for the right bucket, 3 for a neighbouring bucket ("the next one"), else 0.
export function pointsFor(predicted, actualBucket) {
  const d = Math.abs(BUCKETS.indexOf(predicted) - BUCKETS.indexOf(actualBucket));
  if (d === 0) return POINTS_EXACT;
  if (d === 1) return POINTS_ADJACENT;
  return 0;
}
