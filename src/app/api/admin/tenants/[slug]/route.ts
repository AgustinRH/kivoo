import { NextResponse } from "next/server";
import { deleteManagedTenant, getManagedTenant, requireSuperAdmin, updateManagedTenant } from "@/server/admin-tenants";
import { readJson, toErrorResponse } from "@/server/http";
import { adminDeleteTenantSchema, adminUpdateTenantSchema } from "@/lib/validators";

type Context = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    await requireSuperAdmin();
    const { slug } = await context.params;
    const tenant = await getManagedTenant(slug);
    return NextResponse.json(tenant);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    await requireSuperAdmin();
    const { slug } = await context.params;
    const input = adminUpdateTenantSchema.parse(await readJson(request));
    const tenant = await updateManagedTenant(slug, input);
    return NextResponse.json(tenant);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    await requireSuperAdmin();
    const { slug } = await context.params;
    const input = adminDeleteTenantSchema.parse(await readJson(request));
    await deleteManagedTenant(slug, input.confirmSlug);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
