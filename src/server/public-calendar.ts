import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { requireTenant } from "@/server/tenants";
import { addCalendarDays, todayInBusinessZone, weekdayIndex } from "@/lib/time";

const MONTH = /^\d{4}-\d{2}$/;

export type PublicDayState = "open" | "closed" | "vacation" | "past" | "window";

export async function publicMonth(slug: string, month: string) {
  if (!MONTH.test(month)) throw new ApiError(400, "El mes tiene que ser YYYY-MM", "INVALID_DATE");
  const tenant = await requireTenant(slug);
  const today = todayInBusinessZone();
  const lastBookable = addCalendarDays(today, tenant.bookingWindowDays);
  const start = `${month}-01`;
  const [year, monthNumber] = month.split("-").map(Number);
  const nextMonth = monthNumber === 12 ? `${year + 1}-01-01` : `${year}-${String(monthNumber + 1).padStart(2, "0")}-01`;
  const end = addCalendarDays(nextMonth, -1);

  const [hours, closures] = await db(() =>
    Promise.all([
      prisma.availability.findMany({
        where: { tenantId: tenant.id },
        select: { dayOfWeek: true },
      }),
      prisma.closure.findMany({
        where: { tenantId: tenant.id, date: { gte: start, lte: end } },
        select: { date: true, kind: true },
      }),
    ]),
  );
  const openWeekdays = new Set(hours.map((row) => row.dayOfWeek));
  const closureByDate = new Map(closures.map((row) => [row.date, row.kind]));
  const days: { date: string; state: PublicDayState }[] = [];
  for (let date = start; date <= end; date = addCalendarDays(date, 1)) {
    const closure = closureByDate.get(date);
    let state: PublicDayState = "open";
    if (date < today) state = "past";
    else if (date > lastBookable) state = "window";
    else if (closure === "VACATION") state = "vacation";
    else if (closure === "CLOSED" || !openWeekdays.has(weekdayIndex(date))) state = "closed";
    days.push({ date, state });
  }
  return { days };
}
