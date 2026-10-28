import { NextResponse } from "next/server";
import { createManagedTenant, requireSuperAdmin } from "@/server/admin-tenants";
import { readJson, toErrorResponse } from "@/server/http";
import { adminCreateTenantSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    await requireSuperAdmin();
    const input = adminCreateTenantSchema.parse(await readJson(request));
    const tenant = await createManagedTenant(input);
    return NextResponse.json(tenant, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
