import { formatDuration } from "@/lib/format";

export const DURATION_MODES = ["FIXED", "RANGE"] as const;

export type DurationModeName = (typeof DURATION_MODES)[number];

export type DurationShape = {
  durationMode: DurationModeName;
  durationMinutes: number;
  durationMinMinutes: number | null;
  durationMaxMinutes: number | null;
  durationStepMinutes: number | null;
};

export function durationChoices(service: DurationShape): number[] {
  if (service.durationMode !== "RANGE") return [service.durationMinutes];
  const min = service.durationMinMinutes ?? service.durationMinutes;
  const max = service.durationMaxMinutes ?? min;
  const step = service.durationStepMinutes ?? 0;
  if (step < 1 || min < 1 || max < min) return [service.durationMinutes];
  const choices: number[] = [];
  for (let minutes = min; minutes <= max && choices.length < 48; minutes += step) {
    choices.push(minutes);
  }
  return choices.length > 0 ? choices : [service.durationMinutes];
}

export function durationSummary(service: DurationShape): string {
  const choices = durationChoices(service);
  if (service.durationMode !== "RANGE" || choices.length < 2) return formatDuration(choices[0] ?? service.durationMinutes);
  const step = service.durationStepMinutes ?? 0;
  return `${formatDuration(choices[0])}–${formatDuration(choices[choices.length - 1])} · tramos de ${formatDuration(step)}`;
}

/** Precio de la sesión. En fotografía por tramos, el precio guardado es el de la duración mínima. */
export function sessionPriceCents(
  service: Pick<DurationShape, "durationMode" | "durationMinutes" | "durationMinMinutes"> & { priceCents: number },
  chosenMinutes: number,
): number {
  if (service.durationMode !== "RANGE") return service.priceCents;
  const minimum = service.durationMinMinutes ?? service.durationMinutes;
  if (minimum <= 0 || chosenMinutes <= minimum) return service.priceCents;
  return Math.round((service.priceCents * chosenMinutes) / minimum);
}

export function acceptedDuration(service: DurationShape, requested: number | null | undefined, allowDefault: boolean): number | null {
  if (service.durationMode !== "RANGE") return service.durationMinutes;
  const choices = durationChoices(service);
  if (requested == null) return allowDefault ? (choices[0] ?? null) : null;
  return choices.includes(requested) ? requested : null;
}
