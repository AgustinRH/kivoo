import { NextResponse } from "next/server";
import { toErrorResponse } from "@/server/http";
import { getTenantView } from "@/server/tenants";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const tenant = await getTenantView(slug, request);
    return NextResponse.json(tenant);
  } catch (error) {
    return toErrorResponse(error);
  }
}
