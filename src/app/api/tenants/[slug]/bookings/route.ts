import { NextResponse } from "next/server";
import { createBooking, listBookings } from "@/server/bookings";
import { readJson, toErrorResponse } from "@/server/http";
import { createBookingSchema } from "@/lib/validators";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const bookings = await listBookings(slug, request);
    return NextResponse.json({ bookings });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = createBookingSchema.parse(await readJson(request));
    const result = await createBooking(slug, input);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
