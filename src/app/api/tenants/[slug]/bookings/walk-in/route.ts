import { NextResponse } from "next/server";
import { slotsForDay } from "@/lib/availability";
import { walkInBookingSchema } from "@/lib/validators";
import { createWalkIn } from "@/server/bookings";
import { ApiError, readJson, toErrorResponse } from "@/server/http";
import { availabilityMonth } from "@/server/public-calendar";
import { requireTenantAdmin } from "@/server/tenants";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const tenant = await requireTenantAdmin(slug, request);
    const url = new URL(request.url);
    const serviceId = url.searchParams.get("serviceId") ?? "";
    if (!serviceId) throw new ApiError(400, "Elige un servicio", "INVALID_SERVICE");
    const rawDuration = url.searchParams.get("duration");
    const duration = rawDuration == null || rawDuration === "" ? undefined : Number(rawDuration);
    if (duration !== undefined && (!Number.isInteger(duration) || duration < 5 || duration > 480)) {
      throw new ApiError(400, "La duración no es válida", "INVALID_DURATION");
    }
    const staffId = url.searchParams.get("staffId") || undefined;
    const except = url.searchParams.get("except") || undefined;
    const desk = {
      skipNotice: true,
      skipWindow: true,
      ignoreBookingId: except,
      exactDuration: url.searchParams.get("exact") === "1",
    };
    const month = url.searchParams.get("month") ?? "";
    if (month) {
      return NextResponse.json(await availabilityMonth(tenant, month, serviceId, duration, staffId, desk));
    }
    const date = url.searchParams.get("date") ?? "";
    return NextResponse.json(await slotsForDay(tenant.id, serviceId, date, duration, staffId, desk));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = walkInBookingSchema.parse(await readJson(request));
    const booking = await createWalkIn(slug, request, input);
    return NextResponse.json(booking, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
