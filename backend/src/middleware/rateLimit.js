const buckets = new Map();
let lastSweepAt = 0;

/**
 * Small process-local limiter for public endpoints.
 * For multi-instance production deployments, place a shared limiter at the
 * reverse proxy or use a Redis-backed store.
 */
function rateLimit({ windowMs = 60_000, max = 30, message = 'Too many requests. Please try again shortly.' } = {}) {
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    let bucket = buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, max - bucket.count);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (now - lastSweepAt > windowMs) {
      lastSweepAt = now;
      for (const [entryKey, entry] of buckets) {
        if (now >= entry.resetAt) buckets.delete(entryKey);
      }
      // Bound memory if a large number of distinct client IPs are seen.
      if (buckets.size > 10_000) buckets.clear();
    }

    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      return res.status(429).json({ error: message });
    }

    return next();
  };
}

module.exports = {
  loginRateLimit: rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many login attempts. Try again in 15 minutes.' }),
  setupRateLimit: rateLimit({ windowMs: 15 * 60 * 1000, max: 5, message: 'Too many setup attempts. Try again later.' }),
  publicWriteRateLimit: rateLimit({ windowMs: 60 * 1000, max: 20 }),
  publicReadRateLimit: rateLimit({ windowMs: 60 * 1000, max: 90 }),
};
