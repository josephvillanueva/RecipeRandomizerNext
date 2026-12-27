import { spoonacular } from "../../../app/lib/spoonacular";
import { createRandomPool } from "../../../app/lib/random-pool.mjs";
import {
  createRateLimiter,
  rejectIfLimited,
  MINUTE_MS,
} from "../../../app/lib/rate-limit.mjs";

const BATCH_SIZE = 10;

const limiter = createRateLimiter({ rules: [{ limit: 20, windowMs: MINUTE_MS }] });

async function fetchBatch() {
  const { status, body } = await spoonacular("/recipes/random", { number: BATCH_SIZE });
  if (status !== 200) return { status, body };

  // Keep only what the page renders instead of the full upstream payload,
  // which includes long HTML summaries and nutrition data.
  const recipes = (body.recipes ?? []).map(
    ({ id, title, image, readyInMinutes, servings, sourceUrl, spoonacularSourceUrl }) => ({
      id,
      title,
      image,
      readyInMinutes,
      servings,
      sourceUrl,
      spoonacularSourceUrl,
    }),
  );
  return { status, body: recipes };
}

const pool = createRandomPool({ fetchBatch });

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method Not Allowed" });
  }
  if (rejectIfLimited(req, res, limiter)) return;

  const { status, body } = await pool.get();
  // Not cached by the CDN: it would hand every "another" click the same dish.
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(body);
}
