import { madridDate } from "@/lib/time";
import { db, prisma } from "@/server/prisma";
import { requireTenantAdmin } from "@/server/tenants";

export type RegularDto = {
  name: string;
  phone: string | null;
  visits: number;
  lastVisit: string;
  lastService: string;
};

export async function listRegulars(slug: string, request: Request): Promise<RegularDto[]> {
  const tenant = await requireTenantAdmin(slug, request);
  const rows = await db(() =>
    prisma.booking.findMany({
      where: { tenantId: tenant.id, status: { not: "CANCELLED" } },
      orderBy: { startsAt: "desc" },
      take: 2000,
      select: {
        customerName: true,
        customerPhone: true,
        startsAt: true,
        service: { select: { name: true } },
      },
    }),
  );
  const people = new Map<string, RegularDto>();
  for (const row of rows) {
    const key = personKey(row.customerName, row.customerPhone);
    const current = people.get(key);
    if (!current) {
      people.set(key, {
        name: row.customerName,
        phone: row.customerPhone,
        visits: 1,
        lastVisit: row.startsAt.toISOString(),
        lastService: row.service.name,
      });
      continue;
    }
    current.visits += 1;
  }
  return [...people.values()]
    .sort((left, right) => right.lastVisit.localeCompare(left.lastVisit))
    .slice(0, 80)
    .map((person) => ({ ...person, lastVisit: madridDate(new Date(person.lastVisit)) }));
}

function personKey(name: string, phone: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length >= 6) return `tel:${digits}`;
  return `name:${name.trim().toLowerCase().replace(/\s+/g, " ")}`;
}
