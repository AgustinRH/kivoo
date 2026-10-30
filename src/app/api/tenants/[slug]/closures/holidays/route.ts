import { NextResponse } from "next/server";
import { holidayYearSchema } from "@/lib/validators";
import { addHolidayClosures } from "@/server/closures";
import { readJson, toErrorResponse } from "@/server/http";

type Context = { params: Promise<{ slug: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = holidayYearSchema.parse(await readJson(request));
    const payload = await addHolidayClosures(slug, request, input.year);
    return NextResponse.json(payload);
  } catch (error) {
    return toErrorResponse(error);
  }
}
