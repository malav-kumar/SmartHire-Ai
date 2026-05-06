const { buildAnalyzePrompt, buildRankingPrompt } = require('./prompts');
const { deterministicAnalyze, deterministicRank } = require('./deterministicEvaluator');
const { AI_TIMEOUT_MS, getAiProvider } = require('./config');

async function analyzeCandidate(input) {
  const provider = getAiProvider();
  if (provider === 'gemini' || provider === 'grok') {
    return callJsonModel({
      provider,
      prompt: buildAnalyzePrompt(input),
      fallback: () => deterministicAnalyze(input)
    });
  }
  return deterministicAnalyze(input);
}

async function rankCandidates(input) {
  const provider = getAiProvider();
  if (provider === 'gemini' || provider === 'grok') {
    return callJsonModel({
      provider,
      prompt: buildRankingPrompt(input),
      fallback: async () => deterministicRank(input)
    });
  }
  return deterministicRank(input);
}

async function callJsonModel({ provider, prompt, fallback }) {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return fallback();

  const endpoint = provider === 'gemini' ? geminiEndpoint() : grokEndpoint();
  const request = provider === 'gemini' ? geminiRequest(prompt) : grokRequest(prompt);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(endpoint.url, {
      method: 'POST',
      headers: endpoint.headers(apiKey),
      body: JSON.stringify(request),
      signal: controller.signal
    });
  } catch (err) {
    console.error(`AI provider request failed: ${err.message}`);
    return fallback();
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    console.error(`AI provider failed with status ${response.status}`);
    return fallback();
  }

  const payload = await response.json();
  const text = provider === 'gemini'
    ? payload?.candidates?.[0]?.content?.parts?.[0]?.text
    : payload?.choices?.[0]?.message?.content;

  try {
    return JSON.parse(stripCodeFence(text || ''));
  } catch (err) {
    console.error('Failed to parse AI JSON response', err);
    return fallback();
  }
}

function geminiEndpoint() {
  const model = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
  return {
    url: `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    headers: (apiKey) => ({ 'Content-Type': 'application/json', 'x-goog-api-key': apiKey })
  };
}

function grokEndpoint() {
  return {
    url: 'https://api.x.ai/v1/chat/completions',
    headers: (apiKey) => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` })
  };
}

function geminiRequest(prompt) {
  return {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
  };
}

function grokRequest(prompt) {
  return {
    model: process.env.GROK_MODEL || 'grok-beta',
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
    temperature: 0.1
  };
}

function stripCodeFence(text) {
  const trimmed = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) return trimmed;
  return trimmed.slice(firstBrace, lastBrace + 1);
}

module.exports = { analyzeCandidate, rankCandidates };
