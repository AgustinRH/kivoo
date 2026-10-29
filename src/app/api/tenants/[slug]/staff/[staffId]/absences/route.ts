import { NextResponse } from "next/server";
import { staffAbsenceSchema } from "@/lib/validators";
import { readJson, toErrorResponse } from "@/server/http";
import { addStaffAbsence } from "@/server/staff";

type Context = { params: Promise<{ slug: string; staffId: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { slug, staffId } = await context.params;
    const input = staffAbsenceSchema.parse(await readJson(request));
    const absence = await addStaffAbsence(slug, staffId, request, input);
    return NextResponse.json(absence, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
