
import arcjet, { tokenBucket } from "@arcjet/next";

/**
 * Creates Arcjet rate limiter.
 */
export function createRateLimiter({
  refillRate,
  interval,
  capacity,
}) {
  return arcjet({
    key: process.env.ARCJET_KEY,
    characteristics: ["userId"],
    rules: [
      tokenBucket({
        mode: "LIVE",
        refillRate,
        interval,
        capacity,
      }),
    ],
  });
}

/**
 * Checks rate limit.
 */
export async function checkRateLimit(aj, req, userId) {
  // Skip rate limiting during local development.
  if (process.env.NODE_ENV !== "production") {
    return null;
  }

  const decision = await aj.protect(req, {
    userId,
    requested: 1,
  });

  if (decision.isDenied()) {
    return decision.reason.isRateLimit()
      ? "Too many requests. Please try again later."
      : "Request blocked.";
  }

  return null;
}
