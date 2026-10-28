import { NextResponse } from "next/server";
import { slotsForDay } from "@/lib/availability";
import { toErrorResponse } from "@/server/http";
import { requireTenant } from "@/server/tenants";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const tenant = await requireTenant(slug);
    const url = new URL(request.url);
    const serviceId = url.searchParams.get("serviceId") ?? "";
    const date = url.searchParams.get("date") ?? "";
    const day = await slotsForDay(tenant.id, serviceId, date);
    return NextResponse.json(day);
  } catch (error) {
    return toErrorResponse(error);
  }
}
