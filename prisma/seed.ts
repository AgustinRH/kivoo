import { PrismaClient } from "@prisma/client";
import { DEMO_TENANTS } from "../src/lib/demo-tenants";
import { DEFAULT_OPENING_HOURS } from "../src/lib/time";
import { hashAdminKey } from "../src/server/admin-key";

const prisma = new PrismaClient();

async function main() {
  for (const demo of DEMO_TENANTS) {
    const tenant = await prisma.tenant.upsert({
      where: { slug: demo.slug },
      update: {
        name: demo.name,
        niche: demo.niche,
        primaryColor: demo.primaryColor,
        secondaryColor: demo.secondaryColor,
        accentColor: demo.accentColor,
        adminKeyHash: hashAdminKey(demo.adminKey),
      },
      create: {
        name: demo.name,
        slug: demo.slug,
        niche: demo.niche,
        primaryColor: demo.primaryColor,
        secondaryColor: demo.secondaryColor,
        accentColor: demo.accentColor,
        adminKeyHash: hashAdminKey(demo.adminKey),
        planKey: "estudio",
        maxServices: 50,
        maxBookingsPerMonth: 1000,
        subscriptionStatus: "ACTIVE",
      },
    });

    for (const service of demo.services) {
      await prisma.service.upsert({
        where: { tenantId_name: { tenantId: tenant.id, name: service.name } },
        update: {
          description: service.description,
          durationMinutes: service.durationMinutes,
          priceCents: service.priceCents,
          depositCents: service.depositCents,
          currency: service.currency,
          isActive: true,
        },
        create: {
          tenantId: tenant.id,
          name: service.name,
          description: service.description,
          durationMinutes: service.durationMinutes,
          priceCents: service.priceCents,
          depositCents: service.depositCents,
          currency: service.currency,
        },
      });
    }

    await prisma.availability.deleteMany({ where: { tenantId: tenant.id } });
    await prisma.availability.createMany({
      data: DEFAULT_OPENING_HOURS.map((day) => ({ tenantId: tenant.id, ...day })),
    });

    const email = `${demo.slug}@kivoo.test`;
    await prisma.user.upsert({
      where: { email },
      update: {
        name: demo.name,
        passwordHash: hashAdminKey(demo.adminKey),
        role: "TENANT_OWNER",
        tenantId: tenant.id,
      },
      create: {
        email,
        name: demo.name,
        passwordHash: hashAdminKey(demo.adminKey),
        role: "TENANT_OWNER",
        tenantId: tenant.id,
      },
    });
  }

  const adminEmail = process.env.SUPER_ADMIN_EMAIL;
  const adminPassword = process.env.SUPER_ADMIN_PASSWORD;
  if (adminEmail && adminPassword && adminPassword.length >= 8) {
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: {
        name: "Kivoo",
        passwordHash: hashAdminKey(adminPassword),
        role: "SUPER_ADMIN",
        tenantId: null,
      },
      create: {
        email: adminEmail,
        name: "Kivoo",
        passwordHash: hashAdminKey(adminPassword),
        role: "SUPER_ADMIN",
      },
    });
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
