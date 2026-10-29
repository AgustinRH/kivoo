import { NextResponse } from "next/server";
import { toErrorResponse } from "@/server/http";
import { deleteStaffAbsence } from "@/server/staff";

type Context = { params: Promise<{ slug: string; staffId: string; absenceId: string }> };

export async function DELETE(request: Request, context: Context) {
  try {
    const { slug, staffId, absenceId } = await context.params;
    await deleteStaffAbsence(slug, staffId, absenceId, request);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
