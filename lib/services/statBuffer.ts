/**
 * Collects counter bumps in memory and writes them out in one batch at most
 * every `intervalMs`. Every database write wakes the (scale-to-zero) database
 * for several minutes, so one write per visitor keeps it awake all day.
 *
 * Counts held by an instance that is recycled before its next flush are lost;
 * these stats are approximate by design.
 */
export function createStatBuffer(
  write: (counts: Map<string, number>) => Promise<void>,
  intervalMs: number,
  now: () => number = Date.now,
) {
  let pending = new Map<string, number>();
  // Start the clock at creation so a cold start doesn't flush immediately.
  let lastFlush = now();

  return async function add(key: string): Promise<void> {
    pending.set(key, (pending.get(key) ?? 0) + 1);
    if (now() - lastFlush < intervalMs) return;

    const batch = pending;
    pending = new Map();
    lastFlush = now();
    try {
      await write(batch);
    } catch (err) {
      // Keep the counts for the next flush instead of dropping them.
      for (const [k, n] of batch) pending.set(k, (pending.get(k) ?? 0) + n);
      throw err;
    }
  };
}
