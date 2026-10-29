import { NextResponse } from "next/server";
import { adminClientBookingSchema } from "@/lib/validators";
import { deleteAdminClientBooking, updateAdminClientBooking } from "@/server/admin-clients";
import { readJson, toErrorResponse } from "@/server/http";

type Context = { params: Promise<{ id: string; bookingId: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const { id, bookingId } = await context.params;
    const input = adminClientBookingSchema.parse(await readJson(request));
    return NextResponse.json(await updateAdminClientBooking(id, bookingId, input));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_request: Request, context: Context) {
  try {
    const { id, bookingId } = await context.params;
    await deleteAdminClientBooking(id, bookingId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
