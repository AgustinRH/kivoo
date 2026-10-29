import { NextResponse } from "next/server";
import { deleteAdminClientFavorite } from "@/server/admin-clients";
import { toErrorResponse } from "@/server/http";

type Context = { params: Promise<{ id: string; tenantId: string }> };

export async function DELETE(_request: Request, context: Context) {
  try {
    const { id, tenantId } = await context.params;
    await deleteAdminClientFavorite(id, tenantId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
