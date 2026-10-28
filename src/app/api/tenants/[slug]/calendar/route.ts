import { NextResponse } from "next/server";
import { publicMonth } from "@/server/public-calendar";
import { toErrorResponse } from "@/server/http";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const month = new URL(request.url).searchParams.get("month") ?? "";
    const calendar = await publicMonth(slug, month);
    return NextResponse.json(calendar);
  } catch (error) {
    return toErrorResponse(error);
  }
}
