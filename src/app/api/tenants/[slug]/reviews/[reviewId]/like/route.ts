import { ApiError, toErrorResponse } from "@/server/http";

export function POST() {
  return toErrorResponse(new ApiError(404, "Las valoraciones no están disponibles", "NOT_FOUND"));
}
