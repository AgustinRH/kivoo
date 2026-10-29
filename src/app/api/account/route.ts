import { NextResponse } from "next/server";
import { listClientHome } from "@/server/account";
import { toErrorResponse } from "@/server/http";

export async function GET() {
  try {
    return NextResponse.json(await listClientHome());
  } catch (error) {
    return toErrorResponse(error);
  }
}
