import { NextResponse } from "next/server";
import { readJson, toErrorResponse } from "@/server/http";
import { createService, listServices } from "@/server/services";
import { createServiceSchema } from "@/lib/validators";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const services = await listServices(slug, request);
    return NextResponse.json({ services });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = createServiceSchema.parse(await readJson(request));
    const service = await createService(slug, request, input);
    return NextResponse.json(service, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
