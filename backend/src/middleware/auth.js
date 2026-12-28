const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const { AppError } = require('./errorHandler');

/**
 * Verifies the Bearer JWT, loads the user + verified organization membership from DB,
 * and attaches req.auth = { userId, email, name, organizationId, role }.
 * Tenant scope (organizationId) is NEVER trusted from request body/query/headers.
 */
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.'));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      return next(new AppError(401, 'INVALID_TOKEN', 'Invalid or expired authentication token.'));
    }

    const { sub: userId, orgId: organizationId } = payload;
    if (!userId || !organizationId) {
      return next(new AppError(401, 'INVALID_TOKEN', 'Token payload is missing required claims.'));
    }

    const membership = await prisma.organizationMembership.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            status: true,
            isSuperAdmin: true,
          },
        },
        organization: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!membership || membership.user.status !== 'ACTIVE' || membership.organization.status !== 'ACTIVE') {
      return next(new AppError(401, 'UNAUTHORIZED', 'Session is no longer valid for this workspace.'));
    }

    req.auth = {
      userId: membership.user.id,
      email: membership.user.email,
      name: membership.user.name,
      isSuperAdmin: membership.user.isSuperAdmin,
      organizationId: membership.organizationId,
      role: membership.role,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Enforces role-based access control on authenticated routes.
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.auth) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.auth.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
    }
    return next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
};
