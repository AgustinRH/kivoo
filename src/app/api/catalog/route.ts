import { NextResponse } from "next/server";
import { listCatalog } from "@/server/catalog";
import { toErrorResponse } from "@/server/http";

export async function GET() {
  try {
    return NextResponse.json(await listCatalog());
  } catch (error) {
    return toErrorResponse(error);
  }
}
