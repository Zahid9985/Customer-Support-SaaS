const env = require('../../config/env');
const { AppError } = require('../../middleware/errorHandler');

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const REQUEST_TIMEOUT_MS = 30000;

function resolveGeminiModel(requestedModel) {
  if (!requestedModel || !requestedModel.startsWith('gemini-')) {
    return env.defaultLlmModel || 'gemini-3.5-flash-lite';
  }
  return requestedModel;
}

function toGeminiPayload(messages, temperature, tools) {
  const systemParts = [];
  const contents = [];

  for (const msg of messages) {
    if (msg.role === 'system') {
      systemParts.push({ text: msg.content });
    } else if (msg.role === 'assistant' && Array.isArray(msg.rawModelParts) && msg.rawModelParts.length > 0) {
      contents.push({
        role: 'model',
        parts: msg.rawModelParts,
      });
    } else if (msg.role === 'assistant' && Array.isArray(msg.toolCalls) && msg.toolCalls.length > 0) {
      contents.push({
        role: 'model',
        parts: msg.toolCalls.map((tc) => ({
          functionCall: {
            name: tc.name,
            args: tc.args || {},
          },
        })),
      });
    } else if (msg.role === 'tool') {
      contents.push({
        role: 'user',
        parts: [
          {
            functionResponse: {
              name: msg.name,
              response: msg.content && typeof msg.content === 'object' ? msg.content : { result: msg.content },
            },
          },
        ],
      });
    } else {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }],
      });
    }
  }

  const payload = {
    contents,
    generationConfig: {
      temperature,
    },
  };

  if (systemParts.length > 0) {
    payload.systemInstruction = { parts: systemParts };
  }

  if (Array.isArray(tools) && tools.length > 0) {
    payload.tools = [{ functionDeclarations: tools }];
  }

  return payload;
}

async function generateChatCompletion({ messages, model, temperature = 0.2, tools = [] }) {
  if (!env.geminiApiKey) {
    throw new AppError(500, 'LLM_NOT_CONFIGURED', 'Gemini API key is not configured.');
  }

  const resolvedModel = resolveGeminiModel(model);
  const url = `${GEMINI_API_BASE}/${encodeURIComponent(resolvedModel)}:generateContent`;

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.geminiApiKey,
      },
      body: JSON.stringify(toGeminiPayload(messages, temperature, tools)),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    const isTimeout = err.name === 'TimeoutError' || err.name === 'AbortError';
    throw new AppError(
      504,
      isTimeout ? 'LLM_TIMEOUT' : 'LLM_PROVIDER_ERROR',
      isTimeout ? 'Gemini API request timed out.' : 'Failed to reach Gemini API.'
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const providerMessage = data?.error?.message || `Gemini API returned status ${response.status}`;
    throw new AppError(502, 'LLM_PROVIDER_ERROR', providerMessage);
  }

  const parts = data?.candidates?.[0]?.content?.parts || [];
  const toolCalls = [];
  const textChunks = [];

  for (const part of parts) {
    if (part.functionCall) {
      toolCalls.push({
        name: part.functionCall.name,
        args: part.functionCall.args || {},
      });
    } else if (part.text) {
      textChunks.push(part.text);
    }
  }

  const content = textChunks.join('').trim();

  if (!content && toolCalls.length === 0) {
    throw new AppError(502, 'LLM_EMPTY_RESPONSE', 'Gemini API returned an empty response.');
  }

  const usageMeta = data?.usageMetadata || {};

  return {
    provider: 'gemini',
    model: resolvedModel,
    content,
    toolCalls,
    rawModelParts: parts,
    usage: {
      promptTokens: usageMeta.promptTokenCount ?? 0,
      completionTokens: usageMeta.candidatesTokenCount ?? 0,
      totalTokens: usageMeta.totalTokenCount ?? 0,
    },
  };
}

module.exports = {
  generateChatCompletion,
};
