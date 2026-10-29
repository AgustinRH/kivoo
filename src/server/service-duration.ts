import type { Service } from "@prisma/client";
import { acceptedDuration } from "@/lib/service-duration";
import { ApiError } from "@/server/http";
import type { CreateServiceInput } from "@/lib/validators";

export function requireBookingDuration(service: Service, requested: number | undefined, allowDefault: boolean): number {
  const minutes = acceptedDuration(service, requested, allowDefault);
  if (minutes == null) throw new ApiError(400, "Elige una duración de la lista", "INVALID_DURATION");
  return minutes;
}

export function storedDuration(niche: string, input: CreateServiceInput) {
  if (input.durationMode === "RANGE" && niche !== "PHOTO") {
    throw new ApiError(400, "La duración por tramos solo está en fotografía", "INVALID_DURATION");
  }
  if (niche !== "PHOTO" || input.durationMode !== "RANGE") {
    return {
      durationMode: "FIXED" as const,
      durationMinutes: input.durationMinutes,
      durationMinMinutes: null,
      durationMaxMinutes: null,
      durationStepMinutes: null,
    };
  }
  return {
    durationMode: "RANGE" as const,
    durationMinutes: input.durationMinMinutes ?? input.durationMinutes,
    durationMinMinutes: input.durationMinMinutes ?? null,
    durationMaxMinutes: input.durationMaxMinutes ?? null,
    durationStepMinutes: input.durationStepMinutes ?? null,
  };
}
