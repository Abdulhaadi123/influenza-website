/**
 * In-memory rate limiting: a sliding window per key.
 *
 * The counts live in this process and start again from zero when it restarts, which is enough for one
 * server: it stops a script hammering the early-access form, which is the case worth stopping. On a
 * host that runs several copies of the site (serverless functions, for one) each copy counts for itself,
 * so the limits are softer there; the one for the whole form is what keeps the mailbox safe either way.
 *
 * A refused request is not counted, so waiting out the window always works.
 */

type Rule = { windowMs: number; max: number };
export type Verdict = { ok: true } | { ok: false; retryAfter: number };

const LONGEST_DEFAULT = 60_000;
/** Keys kept before old ones are looked for, and how often they are looked for at most. */
const SWEEP_ABOVE_KEYS = 5000;
const SWEEP_EVERY_MS = 30_000;

/** @param rules all of them must pass */
export function createRateLimiter(rules: Rule[]) {
  const hits = new Map<string, number[]>();
  const longest = Math.max(LONGEST_DEFAULT, ...rules.map((r) => r.windowMs));
  let lastSweep = 0;

  return function limit(callerKey: string): Verdict {
    const now = Date.now();
    const key = callerKey || "unknown";
    const times = (hits.get(key) ?? []).filter((t) => now - t < longest);

    for (const rule of rules) {
      const inWindow = times.filter((t) => now - t < rule.windowMs);
      if (inWindow.length >= rule.max) {
        hits.set(key, times);
        // Seconds until the oldest hit in this window stops counting.
        return { ok: false, retryAfter: Math.max(1, Math.ceil((rule.windowMs - (now - inWindow[0])) / 1000)) };
      }
    }

    times.push(now);
    hits.set(key, times);

    // Not on every call: once there are thousands of keys that are all still recent, walking them for each
    // request would make a flood of one-off callers cost the server a pass over the whole map apiece.
    if (hits.size > SWEEP_ABOVE_KEYS && now - lastSweep >= SWEEP_EVERY_MS) {
      lastSweep = now;
      for (const [k, v] of hits) {
        if (v.every((t) => now - t >= longest)) hits.delete(k);
      }
    }
    return { ok: true };
  };
}
