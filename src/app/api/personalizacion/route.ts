import { NextResponse } from "next/server";
import { pageCustomizationSchema } from "@/lib/validators";
import { readJson, toErrorResponse } from "@/server/http";
import { createPageCustomization } from "@/server/page-customizations";

export async function POST(request: Request) {
  try {
    const input = pageCustomizationSchema.parse(await readJson(request));
    await createPageCustomization(input);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
