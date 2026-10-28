import { NextResponse } from "next/server";
import { tenantSummary } from "@/server/tenant-summary";
import { toErrorResponse } from "@/server/http";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const summary = await tenantSummary(slug, request);
    return NextResponse.json(summary);
  } catch (error) {
    return toErrorResponse(error);
  }
}
