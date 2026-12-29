const prisma = require('../../config/prisma');
const getOrderStatusTool = require('./getOrderStatus.tool');
const createSupportTicketTool = require('./createSupportTicket.tool');

const TOOL_REGISTRY = new Map([
  [getOrderStatusTool.name, getOrderStatusTool],
  [createSupportTicketTool.name, createSupportTicketTool],
]);

function getToolDeclarations() {
  return Array.from(TOOL_REGISTRY.values()).map((tool) => tool.declaration);
}

async function logAiAction({ organizationId, conversationId, toolName, args, result, status, idempotencyKey }) {
  try {
    await prisma.aiAction.create({
      data: {
        organizationId,
        conversationId,
        toolName,
        arguments: args || {},
        result: result || {},
        status,
        idempotencyKey: idempotencyKey || null,
      },
    });

    await prisma.auditLog.create({
      data: {
        organizationId,
        actorId: null,
        actorType: 'AI_ORCHESTRATOR',
        action: `AI_TOOL_${status}`,
        resourceType: 'AI_TOOL',
        resourceId: conversationId,
        metadata: { toolName, status },
      },
    });
  } catch (err) {
    console.error('Failed to record ai_actions / audit_logs:', err.message);
  }
}

/**
 * Validates allowlist + Zod schema -> executes tool with tenant/customer context ->
 * sanitizes output -> records ai_actions + audit_logs.
 */
async function executeToolCall({ toolName, rawArgs, context, idempotencyKey }) {
  const { organizationId, conversationId } = context;
  const tool = TOOL_REGISTRY.get(toolName);

  if (!tool) {
    const deniedResult = { error: 'TOOL_NOT_ALLOWED', message: `Tool "${toolName}" is not allowlisted.` };
    await logAiAction({
      organizationId,
      conversationId,
      toolName: String(toolName || 'unknown'),
      args: rawArgs,
      result: deniedResult,
      status: 'DENIED',
    });
    return { status: 'DENIED', result: deniedResult };
  }

  const parsed = tool.inputSchema.safeParse(rawArgs || {});
  if (!parsed.success) {
    const validationResult = {
      error: 'INVALID_TOOL_ARGUMENTS',
      details: parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    };
    await logAiAction({
      organizationId,
      conversationId,
      toolName,
      args: rawArgs,
      result: validationResult,
      status: 'FAILED',
    });
    return { status: 'FAILED', result: validationResult };
  }

  try {
    const { actionStatus, result } = await tool.execute({ args: parsed.data, context });
    await logAiAction({
      organizationId,
      conversationId,
      toolName,
      args: parsed.data,
      result,
      status: actionStatus,
      idempotencyKey,
    });
    return { status: actionStatus, result };
  } catch (err) {
    const errorResult = { error: 'TOOL_EXECUTION_ERROR', message: 'Failed to execute tool safely.' };
    await logAiAction({
      organizationId,
      conversationId,
      toolName,
      args: parsed.data,
      result: errorResult,
      status: 'FAILED',
    });
    return { status: 'FAILED', result: errorResult };
  }
}

module.exports = {
  getToolDeclarations,
  executeToolCall,
};
