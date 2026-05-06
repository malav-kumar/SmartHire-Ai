const { RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW_MS } = require('../config');

const buckets = new Map();
let lastCleanup = 0;

function rateLimit(req, res, next) {
  const key = req.user?.uid || req.ip;
  const now = Date.now();
  cleanupExpiredBuckets(now);
  const bucket = buckets.get(key) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };

  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + RATE_LIMIT_WINDOW_MS;
  }

  bucket.count += 1;
  buckets.set(key, bucket);

  if (bucket.count > RATE_LIMIT_MAX_REQUESTS) {
    return res.status(429).json({
      error: {
        message: 'Too many requests. Please try again shortly.',
        code: 'rate_limited'
      }
    });
  }

  return next();
}

function cleanupExpiredBuckets(now) {
  if (now - lastCleanup < RATE_LIMIT_WINDOW_MS) return;
  lastCleanup = now;
  for (const [key, bucket] of buckets.entries()) {
    if (now > bucket.resetAt) buckets.delete(key);
  }
}

module.exports = { rateLimit };
