const { z } = require('zod');
const prisma = require('../../config/prisma');

const inputSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(2000),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
});

const declaration = {
  name: 'create_support_ticket',
  description:
    'Create a customer support ticket for issues that require follow-up, investigation, or human support.',
  parameters: {
    type: 'object',
    properties: {
      subject: {
        type: 'string',
        description: 'Short summary of the customer issue.',
      },
      description: {
        type: 'string',
        description: 'Detailed description of the issue and relevant context.',
      },
      priority: {
        type: 'string',
        enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
        description: 'Ticket priority level.',
      },
    },
    required: ['subject', 'description'],
  },
};

async function execute({ args, context }) {
  const { organizationId, customerId, conversationId } = context;

  // Idempotency guard: avoid duplicate open tickets with identical subject in the same conversation
  const existing = await prisma.ticket.findFirst({
    where: {
      organizationId,
      conversationId,
      subject: args.subject,
      status: { in: ['OPEN', 'IN_PROGRESS'] },
    },
  });

  if (existing) {
    return {
      actionStatus: 'SUCCESS',
      result: {
        ticket_id: existing.id,
        status: existing.status,
        priority: existing.priority,
        subject: existing.subject,
        deduplicated: true,
        created_at: existing.createdAt.toISOString(),
      },
    };
  }

  const ticket = await prisma.ticket.create({
    data: {
      organizationId,
      customerId,
      conversationId,
      subject: args.subject,
      description: args.description,
      priority: args.priority,
      status: 'OPEN',
    },
  });

  return {
    actionStatus: 'SUCCESS',
    result: {
      ticket_id: ticket.id,
      status: ticket.status,
      priority: ticket.priority,
      subject: ticket.subject,
      deduplicated: false,
      created_at: ticket.createdAt.toISOString(),
    },
  };
}

module.exports = {
  name: 'create_support_ticket',
  inputSchema,
  declaration,
  execute,
};
