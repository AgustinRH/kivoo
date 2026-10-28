import { NextResponse } from "next/server";
import { toErrorResponse } from "@/server/http";
import { cancelByToken, viewCancel } from "@/server/public-cancel";

type Context = { params: Promise<{ token: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const { token } = await context.params;
    return NextResponse.json(await viewCancel(token));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(_request: Request, context: Context) {
  try {
    const { token } = await context.params;
    return NextResponse.json(await cancelByToken(token));
  } catch (error) {
    return toErrorResponse(error);
  }
}
