import { NextResponse } from "next/server";
import { closureRangeSchema, deleteClosuresSchema } from "@/lib/validators";
import { addClosures, listClosures, removeClosures } from "@/server/closures";
import { readJson, toErrorResponse } from "@/server/http";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const closures = await listClosures(slug, request);
    return NextResponse.json({ closures });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = closureRangeSchema.parse(await readJson(request));
    const closures = await addClosures(slug, request, input);
    return NextResponse.json({ closures });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = deleteClosuresSchema.parse(await readJson(request));
    const closures = await removeClosures(slug, request, input);
    return NextResponse.json({ closures });
  } catch (error) {
    return toErrorResponse(error);
  }
}
