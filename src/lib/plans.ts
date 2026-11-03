export const PLAN_KEYS = ["esencial", "pro", "estudio"] as const;

export type PlanKey = (typeof PLAN_KEYS)[number];

export type Plan = {
  key: PlanKey;
  name: string;
  priceCents: number;
  maxServices: number;
  maxBookingsPerMonth: number;
  maxStaff: number;
  audience: string;
};

export const PLANS: readonly Plan[] = [
  {
    key: "esencial",
    name: "Esencial",
    priceCents: 900,
    maxServices: 5,
    maxBookingsPerMonth: 80,
    maxStaff: 1,
    audience: "Ideal para profesionales independientes.",
  },
  {
    key: "pro",
    name: "Pro",
    priceCents: 1900,
    maxServices: 15,
    maxBookingsPerMonth: 300,
    maxStaff: 3,
    audience: "El plan para estudios en crecimiento.",
  },
  {
    key: "estudio",
    name: "Estudio",
    priceCents: 3900,
    maxServices: 50,
    maxBookingsPerMonth: 1000,
    maxStaff: 10,
    audience: "Para locales con mucha rotación.",
  },
];

export function isPlanKey(value: string | null | undefined): value is PlanKey {
  return typeof value === "string" && (PLAN_KEYS as readonly string[]).includes(value);
}

export function planByKey(key: string | null | undefined): Plan | null {
  return PLANS.find((plan) => plan.key === key) ?? null;
}

/** Personas que pueden atender a la vez: el número elegido, sin pasar el tope del plan. */
export function seatedLimit(teamSize: number, planKey: string | null | undefined): number {
  const cap = planByKey(planKey)?.maxStaff ?? 1;
  const size = Number.isInteger(teamSize) ? teamSize : 1;
  return Math.min(Math.max(size, 1), cap);
}

export function planByPrice(cents: number | null | undefined, currency: string | null | undefined): Plan | null {
  if (cents == null || currency?.toLowerCase() !== "eur") return null;
  return PLANS.find((plan) => plan.priceCents === cents) ?? null;
}

export function formatCount(value: number): string {
  return Math.trunc(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatMonthly(cents: number): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}
