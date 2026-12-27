// "Surprise me" picks from a small batch of recent recipes, so many clicks cost
// one Spoonacular call. Each serverless instance keeps its own batch.

export const POOL_TTL_MS = 10 * 60 * 1000;
const RETRY_MS = 60 * 1000;

export function createRandomPool({
  fetchBatch,
  ttlMs = POOL_TTL_MS,
  now = Date.now,
  random = Math.random,
}) {
  let recipes = [];
  let expiresAt = 0;
  let pending = null;
  let last = -1;

  async function refill() {
    const { status, body } = await fetchBatch();
    if (status === 200 && body.length > 0) {
      recipes = body;
      expiresAt = now() + ttlMs;
      last = -1;
    } else {
      // Keep serving the old batch for a while rather than failing.
      expiresAt = now() + RETRY_MS;
    }
    return { status, body };
  }

  /** Never the same recipe twice in a row when there is another to show. */
  function pick() {
    let index = Math.floor(random() * recipes.length);
    if (index === last && recipes.length > 1) index = (index + 1) % recipes.length;
    last = index;
    return recipes[index];
  }

  return {
    async get() {
      if (recipes.length === 0 || now() >= expiresAt) {
        pending ??= refill().finally(() => {
          pending = null;
        });
        const { status, body } = await pending;
        if (recipes.length === 0) {
          return status === 200
            ? { status: 502, body: { error: "The recipe service returned no recipe." } }
            : { status, body };
        }
      }
      return { status: 200, body: pick() };
    },
  };
}
