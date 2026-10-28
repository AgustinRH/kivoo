import { NextResponse } from "next/server";
import { listPublicHours } from "@/server/opening-hours";
import { toErrorResponse } from "@/server/http";

type Context = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const days = await listPublicHours(slug);
    return NextResponse.json({ days });
  } catch (error) {
    return toErrorResponse(error);
  }
}
