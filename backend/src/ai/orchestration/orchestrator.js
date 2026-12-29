const { generateChatCompletion } = require('../providers');
const { getToolDeclarations, executeToolCall } = require('../tools');

const MAX_TOOL_ROUNDS = 3;

/**
 * Runs the AI response loop with allowlisted tool-calling support.
 * Validates schema -> verifies customer ownership -> executes DB action ->
 * sanitizes result -> logs in ai_actions -> returns final response.
 */
async function runOrchestrator({ messages, model, temperature, context }) {
  const tools = getToolDeclarations();
  const workingMessages = [...messages];
  const executedTools = [];
  let totalUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  let lastProvider = null;
  let lastModel = model;

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
    const llmResult = await generateChatCompletion({
      messages: workingMessages,
      model,
      temperature,
      tools: round < MAX_TOOL_ROUNDS ? tools : [],
    });

    lastProvider = llmResult.provider;
    lastModel = llmResult.model;
    totalUsage = {
      promptTokens: totalUsage.promptTokens + (llmResult.usage?.promptTokens || 0),
      completionTokens: totalUsage.completionTokens + (llmResult.usage?.completionTokens || 0),
      totalTokens: totalUsage.totalTokens + (llmResult.usage?.totalTokens || 0),
    };

    if (!Array.isArray(llmResult.toolCalls) || llmResult.toolCalls.length === 0) {
      return {
        provider: lastProvider,
        model: lastModel,
        content: llmResult.content,
        usage: totalUsage,
        executedTools,
      };
    }

    workingMessages.push({
      role: 'assistant',
      toolCalls: llmResult.toolCalls,
      rawModelParts: llmResult.rawModelParts,
    });

    for (const tc of llmResult.toolCalls) {
      const execution = await executeToolCall({
        toolName: tc.name,
        rawArgs: tc.args,
        context,
      });

      executedTools.push({
        tool_name: tc.name,
        status: execution.status,
      });

      workingMessages.push({
        role: 'tool',
        name: tc.name,
        content: execution.result,
      });
    }
  }

  return {
    provider: lastProvider || 'gemini',
    model: lastModel,
    content: 'I was unable to complete that request automatically. Would you like me to connect you with a human support agent?',
    usage: totalUsage,
    executedTools,
  };
}

module.exports = {
  runOrchestrator,
};
