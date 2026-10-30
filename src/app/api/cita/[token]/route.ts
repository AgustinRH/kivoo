import { NextResponse } from "next/server";
import { rescheduleBookingSchema } from "@/lib/validators";
import { readJson, toErrorResponse } from "@/server/http";
import { cancelByToken, rescheduleByToken, slotsByToken, viewCancel } from "@/server/public-cancel";

type Context = { params: Promise<{ token: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { token } = await context.params;
    const url = new URL(request.url);
    const month = url.searchParams.get("month") ?? "";
    const date = url.searchParams.get("date") ?? "";
    if (month || date) return NextResponse.json(await slotsByToken(token, { month: month || undefined, date: date || undefined }));
    return NextResponse.json(await viewCancel(token));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const { token } = await context.params;
    const input = rescheduleBookingSchema.parse(await readJson(request));
    return NextResponse.json(await rescheduleByToken(token, input));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(_request: Request, context: Context) {
  try {
    const { token } = await context.params;
    return NextResponse.json(await cancelByToken(token));
  } catch (error) {
    return toErrorResponse(error);
  }
}
