/**
 * Many people asking for the same thing at once get one shared answer instead of starting the work again.
 * The first ask for a key does the work; every ask in the next `ms` gets that same answer (or that same failure).
 */
export function shareWork<T>(ms: number, now: () => number = Date.now) {
  const kept = new Map<string, { until: number; work: Promise<T> }>();
  return {
    get(key: string, start: () => Promise<T>): Promise<T> {
      const hit = kept.get(key);
      if (hit && hit.until > now()) return hit.work;
      const work = start();
      kept.set(key, { until: now() + ms, work });
      return work;
    },
    clear: () => kept.clear(),
  };
}
