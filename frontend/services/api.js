const FUNCTIONS_BASE_URL = process.env.NEXT_PUBLIC_FUNCTIONS_BASE_URL;
const ANALYZE_URL = process.env.NEXT_PUBLIC_ANALYZE_URL;
const RANK_URL = process.env.NEXT_PUBLIC_RANK_URL;
const REQUEST_TIMEOUT_MS = 30000;

async function postJson(url, payload, token) {
  if (!url) {
    throw new Error('Functions API URL is not configured. Set NEXT_PUBLIC_FUNCTIONS_BASE_URL or endpoint-specific URLs in frontend/.env.local.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`Backend request timed out: ${url}`);
    }
    throw new Error(`Cannot reach backend API at ${url}. Start Firebase Functions emulator or use the deployed Function URL.`);
  } finally {
    clearTimeout(timeout);
  }

  const data = await parseJson(response);
  if (!response.ok) {
    throw new Error(data?.error?.message || 'Request failed');
  }
  return data;
}

async function parseJson(response) {
  try {
    return await response.json();
  } catch {
    return { error: { message: 'Unexpected API response format' } };
  }
}

export function analyzeCandidate(payload, token) {
  return postJson(resolveEndpoint('analyze'), payload, token);
}

export function rankCandidates(payload, token) {
  return postJson(resolveEndpoint('rank'), payload, token);
}

function resolveEndpoint(name) {
  if (name === 'analyze' && ANALYZE_URL) return ANALYZE_URL;
  if (name === 'rank' && RANK_URL) return RANK_URL;
  if (!FUNCTIONS_BASE_URL) return '';
  return `${FUNCTIONS_BASE_URL.replace(/\/$/, '')}/${name}`;
}
