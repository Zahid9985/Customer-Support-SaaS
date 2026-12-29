const env = require('../../config/env');
const { AppError } = require('../../middleware/errorHandler');

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const REQUEST_TIMEOUT_MS = 30000;

function resolveEmbeddingModel() {
  const configured = env.embeddingModel;
  if (!configured || configured === 'text-embedding-3-small' || configured === 'text-embedding-004') {
    return 'gemini-embedding-001';
  }
  return configured;
}

async function embedText(text, model = resolveEmbeddingModel()) {
  if (!env.geminiApiKey) {
    throw new AppError(500, 'EMBEDDING_NOT_CONFIGURED', 'Gemini API key is not configured for embeddings.');
  }

  const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:embedContent`;

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.geminiApiKey,
      },
      body: JSON.stringify({
        model: `models/${model}`,
        content: {
          parts: [{ text }],
        },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    const isTimeout = err.name === 'TimeoutError' || err.name === 'AbortError';
    throw new AppError(
      504,
      isTimeout ? 'EMBEDDING_TIMEOUT' : 'EMBEDDING_PROVIDER_ERROR',
      isTimeout ? 'Gemini embedding request timed out.' : 'Failed to reach Gemini embeddings API.'
    );
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const msg = data?.error?.message || `Gemini embeddings returned status ${response.status}`;
    throw new AppError(502, 'EMBEDDING_PROVIDER_ERROR', msg);
  }

  const values = data?.embedding?.values;
  if (!Array.isArray(values) || values.length === 0) {
    throw new AppError(502, 'EMBEDDING_EMPTY', 'Gemini embeddings returned an empty vector.');
  }

  return values;
}

async function embedTexts(texts) {
  const model = resolveEmbeddingModel();
  const vectors = [];
  for (const text of texts) {
    const vector = await embedText(text, model);
    vectors.push(vector);
  }
  return {
    model,
    dimensions: vectors[0]?.length || 0,
    vectors,
  };
}

module.exports = {
  embedText,
  embedTexts,
  resolveEmbeddingModel,
};
