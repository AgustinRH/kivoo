import { NextResponse } from "next/server";
import { staffSchema } from "@/lib/validators";
import { readJson, toErrorResponse } from "@/server/http";
import { removeStaff, updateStaff } from "@/server/staff";

type Context = { params: Promise<{ slug: string; staffId: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const { slug, staffId } = await context.params;
    const input = staffSchema.parse(await readJson(request));
    return NextResponse.json(await updateStaff(slug, staffId, request, input));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { slug, staffId } = await context.params;
    return NextResponse.json(await removeStaff(slug, staffId, request));
  } catch (error) {
    return toErrorResponse(error);
  }
}
