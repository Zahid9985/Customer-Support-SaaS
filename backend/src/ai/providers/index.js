const env = require('../../config/env');
const openaiProvider = require('./openai.provider');
const mockProvider = require('./mock.provider');

function getLlmProvider() {
  if (env.llmProvider === 'openai' && env.openaiApiKey) {
    return openaiProvider;
  }
  return mockProvider;
}

async function generateChatCompletion(params) {
  const provider = getLlmProvider();
  return provider.generateChatCompletion(params);
}

module.exports = {
  getLlmProvider,
  generateChatCompletion,
};
