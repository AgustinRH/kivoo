import { ApiError, toErrorResponse } from "@/server/http";

function closed() {
  return toErrorResponse(new ApiError(404, "Las valoraciones no están disponibles", "NOT_FOUND"));
}

export function GET() {
  return closed();
}

export function POST() {
  return closed();
}
