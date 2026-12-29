const { z } = require('zod');
const prisma = require('../../config/prisma');

const inputSchema = z.object({
  order_number: z.string().trim().min(2).max(60),
});

const declaration = {
  name: 'get_order_status',
  description:
    'Retrieve the verified status, tracking number, and estimated delivery of an order belonging to the current customer.',
  parameters: {
    type: 'object',
    properties: {
      order_number: {
        type: 'string',
        description: 'The order number to look up (e.g. ORD-1001).',
      },
    },
    required: ['order_number'],
  },
};

async function execute({ args, context }) {
  const { organizationId, customerId, customer } = context;
  const normalizedOrderNumber = args.order_number.toUpperCase();

  if (!customerId || !customer) {
    return {
      actionStatus: 'DENIED',
      result: {
        authorized: false,
        message: 'Customer identity is required to look up order details.',
      },
    };
  }

  const order = await prisma.order.findUnique({
    where: {
      organizationId_orderNumber: {
        organizationId,
        orderNumber: normalizedOrderNumber,
      },
    },
  });

  if (!order) {
    return {
      actionStatus: 'SUCCESS',
      result: {
        found: false,
        order_number: normalizedOrderNumber,
        message: 'No order was found with that order number.',
      },
    };
  }

  // Strict server-side ownership check: never allow reading another customer's order
  if (order.customerId !== customerId) {
    return {
      actionStatus: 'DENIED',
      result: {
        authorized: false,
        order_number: normalizedOrderNumber,
        message: 'Access denied: this order does not belong to the current customer.',
      },
    };
  }

  return {
    actionStatus: 'SUCCESS',
    result: {
      found: true,
      authorized: true,
      order_number: order.orderNumber,
      status: order.status,
      total_amount: order.totalAmount,
      currency: order.currency,
      tracking_number: order.trackingNumber || null,
      estimated_delivery: order.estimatedDelivery ? order.estimatedDelivery.toISOString() : null,
    },
  };
}

module.exports = {
  name: 'get_order_status',
  inputSchema,
  declaration,
  execute,
};
