import type { Prisma } from "@prisma/client";
import { ApiError } from "@/server/http";
import { listOfferedSlots } from "@/lib/availability";
import { seatedLimit } from "@/lib/plans";
import { madridDate, madridTime } from "@/lib/time";

export async function lockTenant(tx: Prisma.TransactionClient, tenantId: string) {
  await tx.$queryRaw`SELECT id FROM "tenants" WHERE id = ${tenantId} FOR UPDATE`;
}

/** Cierra el hueco para esta petición. Otra reserva simultánea espera y luego ve este hueco ocupado. */
export async function claimOfferedSlot(
  tx: Prisma.TransactionClient,
  tenantId: string,
  serviceId: string,
  startsAt: Date,
  durationMinutes: number,
  staffId?: string | null,
): Promise<string | null> {
  await lockTenant(tx, tenantId);
  const time = madridTime(startsAt);
  const date = madridDate(startsAt);
  const shop = await tx.tenant.findUnique({ where: { id: tenantId }, select: { teamSize: true, planKey: true } });
  const seated = await tx.staff.findMany({
    where: { tenantId, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    take: seatedLimit(shop?.teamSize ?? 1, shop?.planKey),
    select: { id: true, services: { where: { serviceId }, select: { serviceId: true } } },
  });
  if (seated.length === 0) {
    throw new ApiError(409, "Este local todavía no tiene a nadie para atender", "STAFF_REQUIRED");
  }
  const people = seated.filter((person) => person.services.length > 0);
  if (people.length === 0) {
    throw new ApiError(409, "Nadie del equipo hace este servicio", "STAFF_REQUIRED");
  }
  const candidates = staffId ? people.filter((person) => person.id === staffId) : people;
  for (const person of candidates) {
    const slots = await listOfferedSlots(tx, tenantId, serviceId, date, Date.now(), durationMinutes, { staffId: person.id });
    if (slots.includes(time)) return person.id;
  }
  throw new ApiError(409, "Ese horario ya no está libre", "SLOT_TAKEN");
}
