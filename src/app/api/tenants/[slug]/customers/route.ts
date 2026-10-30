import { NextResponse } from "next/server";
import { toErrorResponse } from "@/server/http";
import { listRegulars } from "@/server/customers";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const people = await listRegulars(slug, request);
    return NextResponse.json({ people });
  } catch (error) {
    return toErrorResponse(error);
  }
}
