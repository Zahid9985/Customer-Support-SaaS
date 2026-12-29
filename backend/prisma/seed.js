const bcrypt = require('bcryptjs');
const prisma = require('../src/config/prisma');

async function main() {
  const slug = 'demo-ecommerce';
  let org = await prisma.organization.findUnique({ where: { slug } });

  if (!org) {
    const passwordHash = await bcrypt.hash('DemoPass123!', 12);
    org = await prisma.$transaction(async (tx) => {
      const createdOrg = await tx.organization.create({
        data: {
          name: 'Demo E-Commerce Store',
          slug,
          status: 'ACTIVE',
        },
      });

      const owner = await tx.user.upsert({
        where: { email: 'demo-owner@example.com' },
        update: {},
        create: {
          email: 'demo-owner@example.com',
          name: 'Demo Store Owner',
          passwordHash,
          status: 'ACTIVE',
        },
      });

      await tx.organizationMembership.upsert({
        where: {
          organizationId_userId: {
            organizationId: createdOrg.id,
            userId: owner.id,
          },
        },
        update: {},
        create: {
          organizationId: createdOrg.id,
          userId: owner.id,
          role: 'ORG_ADMIN',
        },
      });

      await tx.aiConfiguration.create({
        data: {
          organizationId: createdOrg.id,
          assistantName: 'Demo Store Support',
        },
      });

      return createdOrg;
    });
  }

  const alice = await prisma.customer.upsert({
    where: {
      organizationId_externalCustomerId: {
        organizationId: org.id,
        externalCustomerId: 'CUST-ALICE',
      },
    },
    update: {},
    create: {
      organizationId: org.id,
      externalCustomerId: 'CUST-ALICE',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      isVerified: true,
    },
  });

  const bob = await prisma.customer.upsert({
    where: {
      organizationId_externalCustomerId: {
        organizationId: org.id,
        externalCustomerId: 'CUST-BOB',
      },
    },
    update: {},
    create: {
      organizationId: org.id,
      externalCustomerId: 'CUST-BOB',
      name: 'Bob Smith',
      email: 'bob@example.com',
      isVerified: true,
    },
  });

  await prisma.order.upsert({
    where: {
      organizationId_orderNumber: {
        organizationId: org.id,
        orderNumber: 'ORD-1001',
      },
    },
    update: {},
    create: {
      organizationId: org.id,
      customerId: alice.id,
      orderNumber: 'ORD-1001',
      status: 'SHIPPED',
      totalAmount: 129.99,
      currency: 'USD',
      trackingNumber: 'TRK-99887766',
      estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.order.upsert({
    where: {
      organizationId_orderNumber: {
        organizationId: org.id,
        orderNumber: 'ORD-1002',
      },
    },
    update: {},
    create: {
      organizationId: org.id,
      customerId: alice.id,
      orderNumber: 'ORD-1002',
      status: 'DELIVERED',
      totalAmount: 49.5,
      currency: 'USD',
      trackingNumber: 'TRK-11223344',
    },
  });

  await prisma.order.upsert({
    where: {
      organizationId_orderNumber: {
        organizationId: org.id,
        orderNumber: 'ORD-2001',
      },
    },
    update: {},
    create: {
      organizationId: org.id,
      customerId: bob.id,
      orderNumber: 'ORD-2001',
      status: 'PROCESSING',
      totalAmount: 299.0,
      currency: 'USD',
    },
  });

  console.log('Seeded demo e-commerce org, customers (Alice, Bob), and orders (ORD-1001, ORD-1002, ORD-2001).');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
