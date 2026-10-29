import { ApiError } from "@/server/http";
import { toServiceDto } from "@/server/mappers";
import { db, prisma } from "@/server/prisma";
import { canManageTenant, getSession } from "@/server/session";
import { assertListed, requireTenant, requireTenantAdmin } from "@/server/tenants";
import type { CreateServiceInput, UpdateServiceInput } from "@/lib/validators";
import { storedDuration } from "@/server/service-duration";

export async function listServices(slug: string, _request: Request) {
  const tenant = await requireTenant(slug);
  const session = await getSession();
  const manage = canManageTenant(session, tenant);
  if (!manage) assertListed(tenant);
  const services = await db(() =>
    prisma.service.findMany({
      where: { tenantId: tenant.id, ...(manage ? {} : { isActive: true }) },
      orderBy: { name: "asc" },
    }),
  );
  return services.map(toServiceDto);
}

export async function createService(slug: string, request: Request, input: CreateServiceInput) {
  const tenant = await requireTenantAdmin(slug, request);
  if (!tenant.depositsEnabled && input.depositCents > 0) {
    throw new ApiError(403, "El plan no permite anticipos", "DEPOSITS_DISABLED");
  }

  const service = await db(() =>
    prisma.$transaction(async (tx) => {
      const count = await tx.service.count({ where: { tenantId: tenant.id } });
      if (count >= tenant.maxServices) {
        throw new ApiError(403, "Se alcanzó el límite de servicios del plan", "PLAN_LIMIT");
      }
      return tx.service.create({
        data: {
          tenantId: tenant.id,
          name: input.name,
          description: input.description,
          ...storedDuration(tenant.niche, input),
          priceCents: input.priceCents,
          depositCents: input.depositCents,
          currency: input.currency,
          isActive: input.isActive ?? true,
        },
      });
    }),
  );

  return toServiceDto(service);
}

export async function updateService(
  slug: string,
  serviceId: string,
  request: Request,
  input: UpdateServiceInput,
) {
  const tenant = await requireTenantAdmin(slug, request);
  if (!tenant.depositsEnabled && input.depositCents > 0) {
    throw new ApiError(403, "El plan no permite anticipos", "DEPOSITS_DISABLED");
  }
  const existing = await db(() =>
    prisma.service.findFirst({ where: { id: serviceId, tenantId: tenant.id } }),
  );
  if (!existing) throw new ApiError(404, "No existe ese servicio", "NOT_FOUND");
  const service = await db(() =>
    prisma.service.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        description: input.description,
        ...storedDuration(tenant.niche, input),
        priceCents: input.priceCents,
        depositCents: input.depositCents,
        currency: input.currency,
        ...(input.isActive === undefined ? {} : { isActive: input.isActive }),
      },
    }),
  );
  return toServiceDto(service);
}

export async function deleteService(slug: string, serviceId: string, request: Request) {
  const tenant = await requireTenantAdmin(slug, request);
  const existing = await db(() =>
    prisma.service.findFirst({ where: { id: serviceId, tenantId: tenant.id } }),
  );
  if (!existing) throw new ApiError(404, "No existe ese servicio", "NOT_FOUND");
  const bookings = await db(() => prisma.booking.count({ where: { serviceId: existing.id } }));
  if (bookings > 0) {
    throw new ApiError(409, "Este servicio tiene reservas. Puedes ocultarlo.", "HAS_BOOKINGS");
  }
  await db(() => prisma.service.delete({ where: { id: existing.id } }));
}
