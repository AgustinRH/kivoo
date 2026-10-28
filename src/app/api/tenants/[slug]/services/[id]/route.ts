import { NextResponse } from "next/server";
import { deleteService, updateService } from "@/server/services";
import { readJson, toErrorResponse } from "@/server/http";
import { updateServiceSchema } from "@/lib/validators";

type Context = { params: Promise<{ slug: string; id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const { slug, id } = await context.params;
    const input = updateServiceSchema.parse(await readJson(request));
    const service = await updateService(slug, id, request, input);
    return NextResponse.json(service);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { slug, id } = await context.params;
    await deleteService(slug, id, request);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
