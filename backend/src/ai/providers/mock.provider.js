async function generateChatCompletion({ messages, model = 'mock-assistant-v1' }) {
  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');
  const userText = lastUserMessage ? lastUserMessage.content : '';

  const content = userText
    ? `Thanks for reaching out! I received your message: "${userText}". (Mock AI response — add OPENAI_API_KEY in backend/.env to enable live LLM responses.)`
    : 'Hello! How can I assist you today? (Mock AI response)';

  return {
    provider: 'mock',
    model,
    content,
    usage: {
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
    },
  };
}

module.exports = {
  generateChatCompletion,
};
