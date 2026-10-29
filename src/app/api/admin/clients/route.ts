import { NextResponse } from "next/server";
import { adminCreateClientSchema } from "@/lib/validators";
import { createAdminClient } from "@/server/admin-clients";
import { readJson, toErrorResponse } from "@/server/http";

export async function POST(request: Request) {
  try {
    const input = adminCreateClientSchema.parse(await readJson(request));
    const client = await createAdminClient(input);
    return NextResponse.json(client, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
