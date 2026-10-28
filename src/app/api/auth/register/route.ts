import { NextResponse } from "next/server";
import { applySessionCookie } from "@/server/auth-cookie";
import { registerBusiness, sessionFromUser } from "@/server/auth";
import { createPlanCheckout } from "@/server/billing";
import { ApiError, readJson, toErrorResponse } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { signSession } from "@/lib/session-token";
import { registerSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const input = registerSchema.parse(await readJson(request));
    const { user, tenant } = await registerBusiness(input);
    let checkoutUrl: string;
    try {
      checkoutUrl = await createPlanCheckout(tenant, user.email, tenant.planKey);
    } catch (error) {
      await db(() => prisma.tenant.delete({ where: { id: tenant.id } })).catch(() => undefined);
      throw error;
    }
    const session = sessionFromUser({ ...user, tenant });
    const token = await signSession(session);
    const response = NextResponse.json({ redirectTo: checkoutUrl }, { status: 201 });
    return applySessionCookie(response, token);
  } catch (error) {
    if (error instanceof Error && error.message === "AUTH_SECRET") {
      return toErrorResponse(new ApiError(500, "La sesión no está configurada", "AUTH_CONFIG"));
    }
    return toErrorResponse(error);
  }
}
