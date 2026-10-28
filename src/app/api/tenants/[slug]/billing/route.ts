import { NextResponse } from "next/server";
import { createPlanCheckout } from "@/server/billing";
import { ApiError, toErrorResponse } from "@/server/http";
import { getSession } from "@/server/session";
import { requireTenantAdmin } from "@/server/tenants";

type Params = { params: Promise<{ slug: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { slug } = await params;
    const tenant = await requireTenantAdmin(slug, request);
    const session = await getSession();
    const email = session?.email;
    if (!email) throw new ApiError(401, "Inicia sesión para continuar", "UNAUTHORIZED");
    const url = await createPlanCheckout(tenant, email, tenant.planKey);
    return NextResponse.json({ url });
  } catch (error) {
    return toErrorResponse(error);
  }
}
