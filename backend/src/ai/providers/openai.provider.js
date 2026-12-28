const env = require('../../config/env');
const { AppError } = require('../../middleware/errorHandler');

const OPENAI_CHAT_URL = 'https://api.openai.com/v1/chat/completions';
const REQUEST_TIMEOUT_MS = 30000;

async function generateChatCompletion({ messages, model = env.defaultLlmModel, temperature = 0.2 }) {
  if (!env.openaiApiKey) {
    throw new AppError(500, 'LLM_NOT_CONFIGURED', 'OpenAI API key is not configured.');
  }

  let response;
  try {
    response = await fetch(OPENAI_CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openaiApiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature,
        messages,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    const isTimeout = err.name === 'TimeoutError' || err.name === 'AbortError';
    throw new AppError(
      504,
      isTimeout ? 'LLM_TIMEOUT' : 'LLM_PROVIDER_ERROR',
      isTimeout ? 'AI provider request timed out.' : 'Failed to reach AI provider.'
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const providerMessage = data?.error?.message || `AI provider returned status ${response.status}`;
    throw new AppError(502, 'LLM_PROVIDER_ERROR', providerMessage);
  }

  const choice = data?.choices?.[0];
  const content = choice?.message?.content?.trim();

  if (!content) {
    throw new AppError(502, 'LLM_EMPTY_RESPONSE', 'AI provider returned an empty response.');
  }

  return {
    provider: 'openai',
    model: data.model || model,
    content,
    usage: {
      promptTokens: data.usage?.prompt_tokens ?? 0,
      completionTokens: data.usage?.completion_tokens ?? 0,
      totalTokens: data.usage?.total_tokens ?? 0,
    },
  };
}

module.exports = {
  generateChatCompletion,
};
