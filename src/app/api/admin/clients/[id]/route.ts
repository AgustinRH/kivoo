import { NextResponse } from "next/server";
import { adminUpdateClientSchema } from "@/lib/validators";
import { deleteAdminClient, updateAdminClient } from "@/server/admin-clients";
import { readJson, toErrorResponse } from "@/server/http";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const input = adminUpdateClientSchema.parse(await readJson(request));
    return NextResponse.json(await updateAdminClient(id, input));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_request: Request, context: Context) {
  try {
    const { id } = await context.params;
    await deleteAdminClient(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
