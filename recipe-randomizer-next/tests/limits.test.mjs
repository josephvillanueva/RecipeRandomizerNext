import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp, createDailyBudget, createRateLimiter } from "../app/lib/rate-limit.mjs";
import { createRandomPool } from "../app/lib/random-pool.mjs";
import { normalizeIngredients } from "../app/lib/search-cache.mjs";

test("limits each visitor separately until the window passes", () => {
  let clock = 0;
  const limiter = createRateLimiter({ rules: [{ limit: 2, windowMs: 1000 }], now: () => clock });

  assert.equal(limiter.hit("a").ok, true);
  assert.equal(limiter.hit("a").ok, true);
  assert.deepEqual(limiter.hit("a"), { ok: false, retryAfter: 1 });
  assert.equal(limiter.hit("b").ok, true);
  clock = 1000;
  assert.equal(limiter.hit("a").ok, true);
});

test("the daily budget resets on the next UTC day", () => {
  let clock = 0;
  const budget = createDailyBudget({ limit: 1, now: () => clock });

  assert.equal(budget.take(), true);
  assert.equal(budget.take(), false);
  clock = 24 * 60 * 60 * 1000;
  assert.equal(budget.take(), true);
});

test("reads the address Vercel sets and groups IPv6 by /64", () => {
  assert.equal(clientIp({ headers: { "x-forwarded-for": "203.0.113.7" } }), "203.0.113.7");
  assert.equal(
    clientIp({ headers: { "x-forwarded-for": "2001:db8:1:2:aaaa::1" } }),
    clientIp({ headers: { "x-forwarded-for": "2001:db8:1:2::9" } }),
  );
  assert.equal(clientIp({ headers: {}, socket: { remoteAddress: "127.0.0.1" } }), "127.0.0.1");
});

test("random picks share one batch and do not repeat back to back", async () => {
  let calls = 0;
  let clock = 0;
  const pool = createRandomPool({
    fetchBatch: async () => ({ status: 200, body: (calls++, [1, 2]) }),
    ttlMs: 1000,
    now: () => clock,
    random: () => 0,
  });

  const [first, second] = [await pool.get(), await pool.get()];
  assert.equal(calls, 1);
  assert.notEqual(first.body, second.body);
  clock = 1000;
  await pool.get();
  assert.equal(calls, 2);
});

test("a failed refill serves the old batch, or the error when there is none", async () => {
  let clock = 0;
  let status = 429;
  const pool = createRandomPool({
    fetchBatch: async () => ({ status, body: status === 200 ? [1] : { error: "quota" } }),
    ttlMs: 1000,
    now: () => clock,
  });

  assert.equal((await pool.get()).status, 429);
  status = 200;
  assert.equal((await pool.get()).body, 1);
  status = 429;
  clock = 1000;
  assert.deepEqual(await pool.get(), { status: 200, body: 1 });
});

test("punctuation and spacing do not create new cache keys", () => {
  assert.deepEqual(normalizeIngredients("  Olive   oil!,rice.,(egg)"), ["egg", "olive oil", "rice"]);
});
