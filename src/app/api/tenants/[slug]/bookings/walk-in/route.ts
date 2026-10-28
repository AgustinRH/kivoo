import { NextResponse } from "next/server";
import { createWalkIn } from "@/server/bookings";
import { readJson, toErrorResponse } from "@/server/http";
import { walkInBookingSchema } from "@/lib/validators";

type Context = { params: Promise<{ slug: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = walkInBookingSchema.parse(await readJson(request));
    const booking = await createWalkIn(slug, request, input);
    return NextResponse.json(booking, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
