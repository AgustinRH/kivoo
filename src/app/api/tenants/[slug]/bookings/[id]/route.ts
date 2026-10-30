import { NextResponse } from "next/server";
import { assignBookingStaff, getBookingReceipt, rescheduleBooking, updateBookingDetails, updateBookingStatus } from "@/server/bookings";
import { readJson, toErrorResponse } from "@/server/http";
import { updateBookingPatchSchema } from "@/lib/validators";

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
    const input = updateBookingPatchSchema.parse(await readJson(request));
    const booking = "staffId" in input
      ? await assignBookingStaff(slug, id, request, input.staffId)
      : "status" in input
        ? await updateBookingStatus(slug, id, request, input.status)
        : "customerName" in input
          ? await updateBookingDetails(slug, id, request, input)
          : await rescheduleBooking(slug, id, request, input);
    return NextResponse.json(booking);
  } catch (error) {
    return toErrorResponse(error);
  }
}
