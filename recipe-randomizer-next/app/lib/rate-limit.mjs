// Best-effort limits that protect the daily Spoonacular quota. Counts are held
// in memory, so every serverless instance keeps its own and a restart clears
// them. Kept free of Next.js imports so it can be unit tested with `node --test`.

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/**
 * Fixed window counter per key. `rules` is a list of { limit, windowMs }; a hit
 * is counted only when every rule still has room.
 */
export function createRateLimiter({ rules, maxKeys = 5000, now = Date.now }) {
  const counters = new Map();

  return {
    hit(key) {
      const time = now();
      const windows = counters.get(key) ?? [];
      let retryAfterMs = 0;

      rules.forEach(({ limit, windowMs }, index) => {
        if (!windows[index] || time - windows[index].start >= windowMs) {
          windows[index] = { start: time, count: 0 };
        }
        if (windows[index].count >= limit) {
          retryAfterMs = Math.max(retryAfterMs, windows[index].start + windowMs - time);
        }
      });

      counters.delete(key);
      counters.set(key, windows);
      if (counters.size > maxKeys) counters.delete(counters.keys().next().value);

      if (retryAfterMs > 0) return { ok: false, retryAfter: Math.ceil(retryAfterMs / 1000) };
      for (const window of windows) window.count += 1;
      return { ok: true, retryAfter: 0 };
    },
  };
}

/** At most `limit` calls per UTC day, which is when Spoonacular resets quotas. */
export function createDailyBudget({ limit, now = Date.now }) {
  let day;
  let used = 0;

  return {
    take() {
      const today = Math.floor(now() / DAY_MS);
      if (today !== day) {
        day = today;
        used = 0;
      }
      if (used >= limit) return false;
      used += 1;
      return true;
    },
  };
}

/**
 * The visitor's address. Vercel overwrites X-Forwarded-For with the real client
 * address, so callers cannot fake it there:
 * https://vercel.com/docs/headers/request-headers#x-forwarded-for
 * Behind any other host this header must not be trusted. IPv6 addresses are
 * grouped by /64, since one visitor usually holds a whole block.
 */
export function clientIp(req) {
  const forwarded = String(req.headers?.["x-forwarded-for"] ?? "").split(",")[0].trim();
  const ip = forwarded || req.socket?.remoteAddress || "unknown";
  if (!ip.includes(":") || ip.includes(".")) return ip;

  const [head, tail] = ip.split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const rest = tail ? tail.split(":") : [];
    while (groups.length + rest.length < 8) groups.push("0");
    groups.push(...rest);
  }
  return groups.slice(0, 4).join(":").toLowerCase();
}

export const TOO_FAST_MESSAGE =
  "You're going a bit fast. Please wait a little and try again.";

/** Answers 429 and returns true when this visitor is over the limit. */
export function rejectIfLimited(req, res, limiter) {
  const { ok, retryAfter } = limiter.hit(clientIp(req));
  if (ok) return false;

  res.setHeader("Retry-After", String(retryAfter));
  res.setHeader("Cache-Control", "no-store");
  res.status(429).json({ error: TOO_FAST_MESSAGE });
  return true;
}

export { MINUTE_MS, DAY_MS };
