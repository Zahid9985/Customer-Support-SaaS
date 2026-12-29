const express = require('express');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireAuth } = require('../../middleware/auth');
const conversationsService = require('./conversations.service');

const router = express.Router();

router.use(requireAuth);

const createConversationSchema = z.object({
  customer_id: z.string().uuid().optional(),
  external_customer_id: z.string().min(1).max(120).optional(),
  customer_name: z.string().min(1).max(120).optional(),
  customer_email: z.string().email().optional(),
  channel: z.string().min(1).max(40).optional(),
});

const uuidParamSchema = z.object({
  id: z.string().uuid(),
});

const listConversationsQuerySchema = z.object({
  status: z.enum(['OPEN', 'ESCALATED', 'RESOLVED', 'CLOSED']).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const closeConversationSchema = z.object({
  status: z.literal('CLOSED'),
});

const sendMessageSchema = z.object({
  content: z.string().min(1).max(4000),
  client_message_id: z.string().min(1).max(120).optional(),
  sender_type: z.enum(['CUSTOMER', 'AGENT']).optional(),
});

router.post('/', validate(createConversationSchema), async (req, res, next) => {
  try {
    const conversation = await conversationsService.createConversation({
      organizationId: req.auth.organizationId,
      input: req.body,
    });
    res.status(201).json({ conversation });
  } catch (err) {
    next(err);
  }
});

router.get('/', validate(listConversationsQuerySchema, 'query'), async (req, res, next) => {
  try {
    const result = await conversationsService.listConversations({
      organizationId: req.auth.organizationId,
      status: req.query.status,
      limit: req.query.limit,
      offset: req.query.offset,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const conversation = await conversationsService.getTenantConversationOrThrow(
      req.auth.organizationId,
      req.params.id
    );
    res.json({ conversation });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/:id/messages',
  validate(uuidParamSchema, 'params'),
  validate(paginationQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const result = await conversationsService.listMessages({
        organizationId: req.auth.organizationId,
        conversationId: req.params.id,
        limit: req.query.limit,
        offset: req.query.offset,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id/status',
  validate(uuidParamSchema, 'params'),
  validate(closeConversationSchema),
  async (req, res, next) => {
    try {
      const conversation = await conversationsService.closeConversation({
        organizationId: req.auth.organizationId,
        conversationId: req.params.id,
      });
      res.json({ conversation });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/messages',
  validate(uuidParamSchema, 'params'),
  validate(sendMessageSchema),
  async (req, res, next) => {
    try {
      const result = await conversationsService.sendMessage({
        organizationId: req.auth.organizationId,
        conversationId: req.params.id,
        userId: req.auth.userId,
        content: req.body.content,
        clientMessageId: req.body.client_message_id,
        senderType: req.body.sender_type,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
