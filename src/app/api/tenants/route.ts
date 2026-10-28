import { NextResponse } from "next/server";
import { ApiError, readJson, toErrorResponse } from "@/server/http";
import { getSession } from "@/server/session";
import { createTenant, listTenants } from "@/server/tenants";
import { createTenantSchema } from "@/lib/validators";

export async function GET() {
  try {
    const tenants = await listTenants();
    return NextResponse.json({ tenants });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "SUPER_ADMIN") {
      throw new ApiError(403, "Registra el negocio desde la cuenta de acceso", "FORBIDDEN");
    }
    const input = createTenantSchema.parse(await readJson(request));
    const tenant = await createTenant(input);
    return NextResponse.json(tenant, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
