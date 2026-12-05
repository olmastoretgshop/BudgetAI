/**
 * Simple per-instance rate limit (each Vercel instance keeps its own counters).
 * Enough to stop runaway loops and casual abuse in a friends-sized app.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimited(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    return false;
  }
  b.count++;
  return b.count > limit;
}

export function resetRateLimitsForTests() {
  buckets.clear();
}
