import { NextResponse } from "next/server";
import { ApiError, readJson, toErrorResponse } from "@/server/http";
import { getSession } from "@/server/session";
import { updateTenantSettings } from "@/server/tenant-settings";
import { tenantSettingsSchema } from "@/lib/validators";

type Context = { params: Promise<{ slug: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) throw new ApiError(401, "Inicia sesión para continuar", "UNAUTHORIZED");
    const { slug } = await context.params;
    const input = tenantSettingsSchema.parse(await readJson(request));
    const tenant = await updateTenantSettings(slug, request, session, input);
    return NextResponse.json(tenant);
  } catch (error) {
    return toErrorResponse(error);
  }
}
