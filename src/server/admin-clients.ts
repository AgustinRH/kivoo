import { Prisma } from "@prisma/client";
import { hashAdminKey } from "@/server/admin-key";
import { requireSuperAdmin } from "@/server/admin-tenants";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { buildCustomFields } from "@/lib/custom-fields";
import { slotOnDate } from "@/lib/availability";
import type { NicheName } from "@/lib/types";
import type { AdminClientBookingInput, AdminCreateClientInput, AdminUpdateClientInput } from "@/lib/validators";

async function clientOrThrow(id: string) {
  const client = await db(() => prisma.user.findFirst({ where: { id, role: "CLIENT" }, select: { id: true, email: true } }));
  if (!client) throw new ApiError(404, "No existe ese cliente", "NOT_FOUND");
  return client;
}

async function emailTaken(email: string, exceptId?: string) {
  const existing = await db(() => prisma.user.findUnique({ where: { email }, select: { id: true } }));
  if (existing && existing.id !== exceptId) {
    throw new ApiError(409, "Ya hay una cuenta con ese email", "EMAIL_TAKEN");
  }
}

export async function createAdminClient(input: AdminCreateClientInput) {
  await requireSuperAdmin();
  await emailTaken(input.email);
  return db(() =>
    prisma.user.create({
      data: {
        email: input.email,
        name: input.name,
        passwordHash: hashAdminKey(input.password),
        role: "CLIENT",
      },
      select: { id: true, name: true, email: true },
    }),
  );
}

export async function updateAdminClient(id: string, input: AdminUpdateClientInput) {
  await requireSuperAdmin();
  await clientOrThrow(id);
  await emailTaken(input.email, id);
  const password = input.password?.trim() ?? "";
  return db(() =>
    prisma.user.update({
      where: { id },
      data: {
        name: input.name,
        email: input.email,
        ...(password ? { passwordHash: hashAdminKey(password) } : {}),
      },
      select: { id: true, name: true, email: true },
    }),
  );
}

export async function deleteAdminClient(id: string) {
  await requireSuperAdmin();
  await clientOrThrow(id);
  await db(() => prisma.user.delete({ where: { id } }));
}

export async function updateAdminClientBooking(clientId: string, bookingId: string, input: AdminClientBookingInput) {
  await requireSuperAdmin();
  await clientOrThrow(clientId);
  const booking = await db(() =>
    prisma.booking.findFirst({
      where: { id: bookingId, clientId },
      select: {
        id: true,
        tenantId: true,
        staffId: true,
        startsAt: true,
        endsAt: true,
        tenant: { select: { niche: true } },
      },
    }),
  );
  if (!booking) throw new ApiError(404, "No existe esa cita", "NOT_FOUND");
  const minutes = Math.max(1, Math.round((booking.endsAt.getTime() - booking.startsAt.getTime()) / 60_000));
  const { startsAt, endsAt } = slotOnDate(input.date, input.time, minutes);
  const open = input.status === "PENDING" || input.status === "CONFIRMED";
  if (open) {
    const overlap = await db(() =>
      prisma.booking.findFirst({
        where: {
          id: { not: booking.id },
          tenantId: booking.tenantId,
          status: { in: ["PENDING", "CONFIRMED"] },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
          ...(booking.staffId ? { OR: [{ staffId: booking.staffId }, { staffId: null }] } : {}),
        },
        select: { id: true },
      }),
    );
    if (overlap) throw new ApiError(409, "A esa hora el local ya tiene otra cita", "SLOT_TAKEN");
  }
  const customFields = buildCustomFields(booking.tenant.niche as NicheName, input.customFields);
  return db(() =>
    prisma.booking.update({
      where: { id: booking.id },
      data: {
        customerName: input.customerName,
        customerPhone: input.customerPhone?.trim() ? input.customerPhone.trim() : null,
        notes: input.notes?.trim() ? input.notes.trim() : null,
        status: input.status,
        depositStatus: input.depositStatus,
        depositCents: input.depositCents,
        startsAt,
        endsAt,
        customFields: customFields as Prisma.InputJsonValue,
      },
      select: { id: true },
    }),
  );
}

export async function deleteAdminClientBooking(clientId: string, bookingId: string) {
  await requireSuperAdmin();
  await clientOrThrow(clientId);
  const booking = await db(() => prisma.booking.findFirst({ where: { id: bookingId, clientId }, select: { id: true } }));
  if (!booking) throw new ApiError(404, "No existe esa cita", "NOT_FOUND");
  await db(() => prisma.booking.delete({ where: { id: booking.id } }));
}

export async function deleteAdminClientFavorite(clientId: string, tenantId: string) {
  await requireSuperAdmin();
  await clientOrThrow(clientId);
  await db(() => prisma.favorite.deleteMany({ where: { userId: clientId, tenantId } }));
}
