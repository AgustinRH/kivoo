import { NextResponse } from "next/server";
import { claimBooking } from "@/server/account";
import { readJson, toErrorResponse } from "@/server/http";
import { z } from "zod";
import { cancelTokenSchema } from "@/lib/validators";

const claimSchema = z.object({ token: cancelTokenSchema });

export async function POST(request: Request) {
  try {
    const input = claimSchema.parse(await readJson(request));
    return NextResponse.json(await claimBooking(input.token));
  } catch (error) {
    return toErrorResponse(error);
  }
}
