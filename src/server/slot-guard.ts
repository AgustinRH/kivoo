import type { Prisma } from "@prisma/client";
import { ApiError } from "@/server/http";
import { listOfferedSlots } from "@/lib/availability";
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
) {
  await lockTenant(tx, tenantId);
  const slots = await listOfferedSlots(tx, tenantId, serviceId, madridDate(startsAt), Date.now(), durationMinutes);
  if (!slots.includes(madridTime(startsAt))) {
    throw new ApiError(409, "Ese horario ya no está libre", "SLOT_TAKEN");
  }
}
