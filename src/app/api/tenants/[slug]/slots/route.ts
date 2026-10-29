import { NextResponse } from "next/server";
import { slotsForDay } from "@/lib/availability";
import { ApiError, toErrorResponse } from "@/server/http";
import { assertListed, requireTenant } from "@/server/tenants";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const tenant = await requireTenant(slug);
    assertListed(tenant);
    const url = new URL(request.url);
    const serviceId = url.searchParams.get("serviceId") ?? "";
    const date = url.searchParams.get("date") ?? "";
    const rawDuration = url.searchParams.get("duration");
    const duration = rawDuration == null || rawDuration === "" ? undefined : Number(rawDuration);
    if (duration !== undefined && (!Number.isInteger(duration) || duration < 5 || duration > 480)) {
      throw new ApiError(400, "La duración no es válida", "INVALID_DURATION");
    }
    const staffId = url.searchParams.get("staffId") || undefined;
    const day = await slotsForDay(tenant.id, serviceId, date, duration, staffId);
    return NextResponse.json(day);
  } catch (error) {
    return toErrorResponse(error);
  }
}
