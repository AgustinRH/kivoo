import { NextResponse } from "next/server";
import { startCheckout } from "@/server/checkout";
import { readJson, toErrorResponse } from "@/server/http";
import { checkoutSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const input = checkoutSchema.parse(await readJson(request));
    const result = await startCheckout(input);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
