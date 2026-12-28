const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const prisma = require('../../config/prisma');
const { AppError } = require('../../middleware/errorHandler');

const BCRYPT_ROUNDS = 12;

function toSlug(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function signAccessToken({ userId, organizationId, role }) {
  return jwt.sign(
    {
      sub: userId,
      orgId: organizationId,
      role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function createRefreshToken(userId, tx = prisma) {
  const rawToken = crypto.randomBytes(48).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await tx.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(rawToken),
      expiresAt,
    },
  });

  return rawToken;
}

async function registerOrganization({ organizationName, organizationSlug, name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const slug = toSlug(organizationSlug || organizationName);

  if (!slug) {
    throw new AppError(400, 'INVALID_SLUG', 'Organization name or slug must contain alphanumeric characters.');
  }

  const [existingUser, existingOrg] = await Promise.all([
    prisma.user.findUnique({ where: { email: normalizedEmail } }),
    prisma.organization.findUnique({ where: { slug } }),
  ]);

  if (existingUser) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
  }
  if (existingOrg) {
    throw new AppError(409, 'ORGANIZATION_SLUG_EXISTS', 'An organization with this slug already exists.');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const result = await prisma.$transaction(async (tx) => {
    const organization = await tx.organization.create({
      data: {
        name: organizationName.trim(),
        slug,
        status: 'ACTIVE',
      },
    });

    const user = await tx.user.create({
      data: {
        email: normalizedEmail,
        name: name.trim(),
        passwordHash,
        status: 'ACTIVE',
      },
    });

    const membership = await tx.organizationMembership.create({
      data: {
        organizationId: organization.id,
        userId: user.id,
        role: 'ORG_ADMIN',
      },
    });

    await tx.aiConfiguration.create({
      data: {
        organizationId: organization.id,
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        actorId: user.id,
        actorType: 'USER',
        action: 'AUTH_REGISTER',
        resourceType: 'ORGANIZATION',
        resourceId: organization.id,
        metadata: { email: user.email, role: membership.role },
      },
    });

    const refreshToken = await createRefreshToken(user.id, tx);

    return { organization, user, membership, refreshToken };
  });

  const accessToken = signAccessToken({
    userId: result.user.id,
    organizationId: result.organization.id,
    role: result.membership.role,
  });

  return {
    access_token: accessToken,
    refresh_token: result.refreshToken,
    token_type: 'Bearer',
    user: {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      role: result.membership.role,
    },
    organization: {
      id: result.organization.id,
      name: result.organization.name,
      slug: result.organization.slug,
      widget_key: result.organization.widgetKey,
    },
  };
}

async function login({ email, password, organizationSlug }) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
      memberships: {
        include: {
          organization: true,
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!user || user.status !== 'ACTIVE') {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const activeMemberships = user.memberships.filter((m) => m.organization.status === 'ACTIVE');
  if (activeMemberships.length === 0) {
    throw new AppError(403, 'NO_ACTIVE_ORGANIZATION', 'No active organization membership found for this user.');
  }

  const selectedMembership = organizationSlug
    ? activeMemberships.find((m) => m.organization.slug === organizationSlug.trim().toLowerCase())
    : activeMemberships[0];

  if (!selectedMembership) {
    throw new AppError(403, 'ORGANIZATION_ACCESS_DENIED', 'User is not a member of the requested organization.');
  }

  const refreshToken = await createRefreshToken(user.id);
  const accessToken = signAccessToken({
    userId: user.id,
    organizationId: selectedMembership.organizationId,
    role: selectedMembership.role,
  });

  await prisma.auditLog.create({
    data: {
      organizationId: selectedMembership.organizationId,
      actorId: user.id,
      actorType: 'USER',
      action: 'AUTH_LOGIN',
      resourceType: 'USER',
      resourceId: user.id,
    },
  });

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: 'Bearer',
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: selectedMembership.role,
    },
    organization: {
      id: selectedMembership.organization.id,
      name: selectedMembership.organization.name,
      slug: selectedMembership.organization.slug,
      widget_key: selectedMembership.organization.widgetKey,
    },
  };
}

async function logout({ userId, organizationId, refreshToken }) {
  if (refreshToken) {
    await prisma.refreshToken.updateMany({
      where: {
        userId,
        tokenHash: hashToken(refreshToken),
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  } else {
    await prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  }

  await prisma.auditLog.create({
    data: {
      organizationId,
      actorId: userId,
      actorType: 'USER',
      action: 'AUTH_LOGOUT',
      resourceType: 'USER',
      resourceId: userId,
    },
  });

  return { message: 'Logged out successfully.' };
}

module.exports = {
  registerOrganization,
  login,
  logout,
};
