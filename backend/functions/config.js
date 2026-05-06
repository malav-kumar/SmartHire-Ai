const DEFAULT_ALLOWED_ORIGINS = [
  /^https:\/\/.*\.web\.app$/,
  /^https:\/\/.*\.firebaseapp\.com$/,
  /^http:\/\/localhost:\d+$/,
  /^http:\/\/127\.0\.0\.1:\d+$/
];

function getAiProvider() {
  const provider = (process.env.AI_PROVIDER || 'deterministic').toLowerCase();
  return ['deterministic', 'gemini', 'grok'].includes(provider) ? provider : 'deterministic';
}

function getAllowedOrigins() {
  return (process.env.FRONTEND_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  const configured = getAllowedOrigins();
  if (configured.length) return configured.includes(origin);
  return DEFAULT_ALLOWED_ORIGINS.some((pattern) => pattern.test(origin));
}

module.exports = {
  AI_TIMEOUT_MS: Number(process.env.AI_TIMEOUT_MS || 15000),
  MAX_RESUMES_PER_RANKING: Number(process.env.MAX_RESUMES_PER_RANKING || 20),
  RATE_LIMIT_MAX_REQUESTS: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 30),
  RATE_LIMIT_WINDOW_MS: Number(process.env.RATE_LIMIT_WINDOW_MS || 60000),
  getAiProvider,
  isAllowedOrigin
};
