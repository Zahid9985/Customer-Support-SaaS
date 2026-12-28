const express = require('express');
const { z } = require('zod');
const prisma = require('../../config/prisma');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { AppError } = require('../../middleware/errorHandler');

const router = express.Router();

const updateOrgSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  widgetConfig: z.record(z.unknown()).optional(),
});

// GET /api/v1/organizations/me
// Strictly scoped to req.auth.organizationId derived from verified JWT + DB membership.
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const organization = await prisma.organization.findUnique({
      where: { id: req.auth.organizationId },
      include: {
        aiConfiguration: true,
      },
    });

    if (!organization) {
      return next(new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found.'));
    }

    return res.json({
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        status: organization.status,
        widget_key: organization.widgetKey,
        widget_config: organization.widgetConfig,
        created_at: organization.createdAt,
        updated_at: organization.updatedAt,
      },
      ai_configuration: organization.aiConfiguration
        ? {
            assistant_name: organization.aiConfiguration.assistantName,
            greeting_message: organization.aiConfiguration.greetingMessage,
            model_name: organization.aiConfiguration.modelName,
            temperature: organization.aiConfiguration.temperature,
            escalation_enabled: organization.aiConfiguration.escalationEnabled,
          }
        : null,
      membership: {
        user_id: req.auth.userId,
        email: req.auth.email,
        name: req.auth.name,
        role: req.auth.role,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/organizations/me
router.patch('/me', requireAuth, requireRole('ORG_ADMIN'), validate(updateOrgSchema), async (req, res, next) => {
  try {
    const updated = await prisma.organization.update({
      where: { id: req.auth.organizationId },
      data: {
        ...(req.body.name !== undefined ? { name: req.body.name.trim() } : {}),
        ...(req.body.widgetConfig !== undefined ? { widgetConfig: req.body.widgetConfig } : {}),
      },
    });

    return res.json({
      organization: {
        id: updated.id,
        name: updated.name,
        slug: updated.slug,
        status: updated.status,
        widget_key: updated.widgetKey,
        widget_config: updated.widgetConfig,
        updated_at: updated.updatedAt,
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
