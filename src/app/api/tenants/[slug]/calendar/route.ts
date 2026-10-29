import { NextResponse } from "next/server";
import { ApiError, toErrorResponse } from "@/server/http";
import { publicMonth } from "@/server/public-calendar";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const url = new URL(request.url);
    const month = url.searchParams.get("month") ?? "";
    const serviceId = url.searchParams.get("serviceId") ?? undefined;
    const rawDuration = url.searchParams.get("duration");
    const duration = rawDuration == null || rawDuration === "" ? undefined : Number(rawDuration);
    if (duration !== undefined && (!Number.isInteger(duration) || duration < 5 || duration > 480)) {
      throw new ApiError(400, "La duración no es válida", "INVALID_DURATION");
    }
    const staffId = url.searchParams.get("staffId") || undefined;
    const calendar = await publicMonth(slug, month, serviceId, duration, staffId);
    return NextResponse.json(calendar);
  } catch (error) {
    return toErrorResponse(error);
  }
}
