import { NextResponse } from "next/server";
import { listOpeningHours, replaceOpeningHours } from "@/server/opening-hours";
import { readJson, toErrorResponse } from "@/server/http";
import { availabilitySchema } from "@/lib/validators";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const days = await listOpeningHours(slug, request);
    return NextResponse.json({ days });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PUT(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = availabilitySchema.parse(await readJson(request));
    const days = await replaceOpeningHours(slug, request, input);
    return NextResponse.json({ days });
  } catch (error) {
    return toErrorResponse(error);
  }
}
