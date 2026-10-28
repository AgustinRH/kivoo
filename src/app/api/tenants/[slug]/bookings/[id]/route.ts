import { NextResponse } from "next/server";
import { getBookingReceipt, updateBookingStatus } from "@/server/bookings";
import { readJson, toErrorResponse } from "@/server/http";
import { updateBookingStatusSchema } from "@/lib/validators";

type Context = { params: Promise<{ slug: string; id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const { slug, id } = await context.params;
    const booking = await getBookingReceipt(slug, id);
    return NextResponse.json(booking);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const { slug, id } = await context.params;
    const input = updateBookingStatusSchema.parse(await readJson(request));
    const booking = await updateBookingStatus(slug, id, request, input.status);
    return NextResponse.json(booking);
  } catch (error) {
    return toErrorResponse(error);
  }
}
