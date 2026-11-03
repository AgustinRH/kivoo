import type { Prisma } from "@prisma/client";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { canManageTenant, getSession } from "@/server/session";
import { assertListed, requireTenant, requireTenantAdmin } from "@/server/tenants";
import { planByKey, seatedLimit } from "@/lib/plans";
import { minutesFromTime } from "@/lib/time";
import type { StaffAbsenceInput, StaffInput } from "@/lib/validators";

const staffSelect = {
  id: true,
  name: true,
  photoUrl: true,
  isActive: true,
  matchesVenue: true,
  sortOrder: true,
  services: { select: { serviceId: true } },
  hours: { orderBy: [{ dayOfWeek: "asc" as const }, { startTime: "asc" as const }] },
  absences: { orderBy: [{ date: "asc" as const }, { startTime: "asc" as const }] },
};

function cleanPhoto(value: string | null | undefined): string | null {
  const text = value?.trim() ?? "";
  if (!text) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("protocol");
  } catch {
    throw new ApiError(400, "La foto tiene que ser un enlace http o https", "INVALID_PHOTO");
  }
  return text;
}

function present(row: {
  id: string;
  name: string;
  photoUrl: string | null;
  isActive: boolean;
  matchesVenue: boolean;
  sortOrder: number;
  services: { serviceId: string }[];
  hours: { dayOfWeek: number; startTime: string; endTime: string }[];
  absences: { id: string; date: string; startTime: string | null; endTime: string | null; note: string | null; venueBlockId: string | null }[];
}) {
  return {
    id: row.id,
    name: row.name,
    photoUrl: row.photoUrl,
    isActive: row.isActive,
    matchesVenue: row.matchesVenue,
    sortOrder: row.sortOrder,
    serviceIds: row.services.map((item) => item.serviceId),
    hours: row.hours.map((hour) => ({ dayOfWeek: hour.dayOfWeek, startTime: hour.startTime, endTime: hour.endTime })),
    absences: row.absences,
  };
}

function assertHours(hours: StaffInput["hours"]) {
  const byDay = new Map<number, [number, number][]>();
  for (const hour of hours) {
    const start = minutesFromTime(hour.startTime);
    const end = minutesFromTime(hour.endTime);
    if (end <= start) throw new ApiError(400, "La hora de fin tiene que ser posterior al inicio", "INVALID_HOURS");
    const list = byDay.get(hour.dayOfWeek) ?? [];
    if (list.some(([left, right]) => start < right && end > left)) {
      throw new ApiError(400, "Los horarios de un mismo día se pisan", "INVALID_HOURS");
    }
    list.push([start, end]);
    byDay.set(hour.dayOfWeek, list);
  }
}

/** Copia el horario semanal y las pausas del local en quien tenga marcado «Igual que el local». */
export async function refreshVenueStaff(client: Prisma.TransactionClient, tenantId: string) {
  const people = await client.staff.findMany({ where: { tenantId, matchesVenue: true }, select: { id: true } });
  if (people.length === 0) return;
  const hours = await client.availability.findMany({
    where: { tenantId },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
  const blocks = await client.timeBlock.findMany({
    where: { tenantId },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });
  for (const person of people) {
    await client.staffHour.deleteMany({ where: { staffId: person.id } });
    if (hours.length > 0) {
      await client.staffHour.createMany({
        data: hours.map((hour) => ({
          staffId: person.id,
          dayOfWeek: hour.dayOfWeek,
          startTime: hour.startTime,
          endTime: hour.endTime,
        })),
      });
    }
    await client.staffAbsence.deleteMany({ where: { staffId: person.id, venueBlockId: { not: null } } });
    if (blocks.length > 0) {
      await client.staffAbsence.createMany({
        data: blocks.map((block) => ({
          staffId: person.id,
          date: block.date,
          startTime: block.startTime,
          endTime: block.endTime,
          note: block.note?.trim() || "Pausa del local",
          venueBlockId: block.id,
        })),
      });
    }
  }
}

async function ownedServices(tenantId: string, serviceIds: string[]) {
  const services = await db(() =>
    prisma.service.findMany({ where: { tenantId, id: { in: serviceIds } }, select: { id: true } }),
  );
  if (services.length !== new Set(serviceIds).size) {
    throw new ApiError(400, "Alguno de esos servicios no es de este local", "INVALID_SERVICE");
  }
}

export async function listStaff(slug: string, request: Request) {
  const tenant = await requireTenant(slug);
  const session = await getSession();
  const manage = canManageTenant(session, tenant);
  if (!manage) assertListed(tenant);
  const url = new URL(request.url);
  const serviceId = url.searchParams.get("serviceId") ?? "";
    if (serviceId || !manage) {
    const seated = await db(() =>
      prisma.staff.findMany({
        where: { tenantId: tenant.id, isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        take: seatedLimit(tenant.teamSize, tenant.planKey),
        select: { id: true, name: true, photoUrl: true, services: { select: { serviceId: true } } },
      }),
    );
    const staff = seated
      .filter((person) => !serviceId || person.services.some((item) => item.serviceId === serviceId))
      .map((person) => ({ id: person.id, name: person.name, photoUrl: person.photoUrl }));
    return { teamSize: tenant.teamSize, maxStaff: planByKey(tenant.planKey)?.maxStaff ?? 1, staff };
  }
  const rows = await db(() =>
    prisma.staff.findMany({
      where: { tenantId: tenant.id },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: staffSelect,
    }),
  );
  return { teamSize: tenant.teamSize, maxStaff: planByKey(tenant.planKey)?.maxStaff ?? 1, staff: rows.map((row) => present(row)) };
}

async function assertSeat(tenantId: string, teamSize: number, planKey: string, activating: boolean) {
  if (!activating) return;
  const cap = seatedLimit(teamSize, planKey);
  const active = await db(() => prisma.staff.count({ where: { tenantId, isActive: true } }));
  if (active >= cap) {
    const planCap = planByKey(planKey)?.maxStaff ?? cap;
    if (cap < teamSize || active >= planCap) {
      throw new ApiError(400, planCap === 1 ? "Tu plan incluye 1 persona." : `Tu plan incluye hasta ${planCap} personas.`, "PLAN_LIMIT");
    }
    throw new ApiError(400, `Con ${cap === 1 ? "una persona" : `${cap} personas`} el equipo ya está completo`, "TEAM_FULL");
  }
}

async function assertKeepsSomeone(tenantId: string, staffId: string) {
  const others = await db(() => prisma.staff.count({ where: { tenantId, isActive: true, id: { not: staffId } } }));
  if (others === 0) {
    throw new ApiError(400, "Tiene que quedar al menos una persona atendiendo", "TEAM_REQUIRED");
  }
}

export async function setTeamSize(slug: string, request: Request, teamSize: number) {
  const tenant = await requireTenantAdmin(slug, request);
  const cap = planByKey(tenant.planKey)?.maxStaff ?? 1;
  if (teamSize > cap) {
    throw new ApiError(400, cap === 1 ? "Tu plan incluye 1 persona." : `Tu plan incluye hasta ${cap} personas.`, "PLAN_LIMIT");
  }
  const active = await db(() => prisma.staff.count({ where: { tenantId: tenant.id, isActive: true } }));
  if (active > teamSize) {
    throw new ApiError(400, "Oculta a quien sobre antes de bajar el número", "TEAM_FULL");
  }
  await db(() => prisma.tenant.update({ where: { id: tenant.id }, data: { teamSize } }));
  return { teamSize, maxStaff: cap };
}

export async function createStaff(slug: string, request: Request, input: StaffInput) {
  const tenant = await requireTenantAdmin(slug, request);
  const matchesVenue = input.matchesVenue === true;
  if (!matchesVenue) assertHours(input.hours);
  await ownedServices(tenant.id, input.serviceIds);
  const active = input.isActive ?? true;
  await assertSeat(tenant.id, tenant.teamSize, tenant.planKey, active);
  const row = await db(() =>
    prisma.$transaction(async (tx) => {
      const created = await tx.staff.create({
        data: {
          tenantId: tenant.id,
          name: input.name,
          photoUrl: cleanPhoto(input.photoUrl),
          isActive: active,
          matchesVenue,
          services: { create: input.serviceIds.map((serviceId) => ({ serviceId })) },
          ...(matchesVenue ? {} : { hours: { create: input.hours } }),
        },
        select: { id: true },
      });
      if (matchesVenue) await refreshVenueStaff(tx, tenant.id);
      return tx.staff.findUniqueOrThrow({ where: { id: created.id }, select: staffSelect });
    }),
  );
  return present(row);
}

export async function updateStaff(slug: string, staffId: string, request: Request, input: StaffInput) {
  const tenant = await requireTenantAdmin(slug, request);
  const matchesVenue = input.matchesVenue === true;
  if (!matchesVenue) assertHours(input.hours);
  await ownedServices(tenant.id, input.serviceIds);
  const current = await db(() => prisma.staff.findFirst({ where: { id: staffId, tenantId: tenant.id }, select: { id: true, isActive: true } }));
  if (!current) throw new ApiError(404, "No existe esa persona", "NOT_FOUND");
  const active = input.isActive ?? true;
  if (!active) await assertKeepsSomeone(tenant.id, current.id);
  await assertSeat(tenant.id, tenant.teamSize, tenant.planKey, active && !current.isActive);
  const row = await db(() =>
    prisma.$transaction(async (tx) => {
      await tx.staff.update({
        where: { id: current.id },
        data: {
          name: input.name,
          photoUrl: cleanPhoto(input.photoUrl),
          isActive: active,
          matchesVenue,
          services: { deleteMany: {}, create: input.serviceIds.map((serviceId) => ({ serviceId })) },
          ...(matchesVenue ? {} : { hours: { deleteMany: {}, create: input.hours } }),
        },
      });
      if (matchesVenue) await refreshVenueStaff(tx, tenant.id);
      else await tx.staffAbsence.deleteMany({ where: { staffId: current.id, venueBlockId: { not: null } } });
      return tx.staff.findUniqueOrThrow({ where: { id: current.id }, select: staffSelect });
    }),
  );
  return present(row);
}

export async function removeStaff(slug: string, staffId: string, request: Request) {
  const tenant = await requireTenantAdmin(slug, request);
  const current = await db(() =>
    prisma.staff.findFirst({
      where: { id: staffId, tenantId: tenant.id },
      select: { id: true, isActive: true, _count: { select: { bookings: true } } },
    }),
  );
  if (!current) throw new ApiError(404, "No existe esa persona", "NOT_FOUND");
  if (current.isActive) await assertKeepsSomeone(tenant.id, current.id);
  if (current._count.bookings > 0) {
    await db(() => prisma.staff.update({ where: { id: current.id }, data: { isActive: false } }));
    return { hidden: true };
  }
  await db(() => prisma.staff.delete({ where: { id: current.id } }));
  return { hidden: false };
}

export async function addStaffAbsence(slug: string, staffId: string, request: Request, input: StaffAbsenceInput) {
  const tenant = await requireTenantAdmin(slug, request);
  const current = await db(() => prisma.staff.findFirst({ where: { id: staffId, tenantId: tenant.id }, select: { id: true } }));
  if (!current) throw new ApiError(404, "No existe esa persona", "NOT_FOUND");
  const wholeDay = !input.startTime && !input.endTime;
  if (!wholeDay && (!input.startTime || !input.endTime)) {
    throw new ApiError(400, "Indica la hora de inicio y de fin, o deja el día entero", "INVALID_HOURS");
  }
  if (input.startTime && input.endTime && minutesFromTime(input.endTime) <= minutesFromTime(input.startTime)) {
    throw new ApiError(400, "La hora de fin tiene que ser posterior al inicio", "INVALID_HOURS");
  }
  return db(() =>
    prisma.staffAbsence.create({
      data: {
        staffId: current.id,
        date: input.date,
        startTime: wholeDay ? null : input.startTime,
        endTime: wholeDay ? null : input.endTime,
        note: input.note,
      },
    }),
  );
}

export async function deleteStaffAbsence(slug: string, staffId: string, absenceId: string, request: Request) {
  const tenant = await requireTenantAdmin(slug, request);
  const current = await db(() =>
    prisma.staffAbsence.findFirst({ where: { id: absenceId, staffId, staff: { tenantId: tenant.id } }, select: { id: true } }),
  );
  if (!current) throw new ApiError(404, "No existe esa ausencia", "NOT_FOUND");
  await db(() => prisma.staffAbsence.delete({ where: { id: current.id } }));
}
