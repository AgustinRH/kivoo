export const PLAN_KEYS = ["esencial", "pro", "estudio"] as const;

export type PlanKey = (typeof PLAN_KEYS)[number];

export type Plan = {
  key: PlanKey;
  name: string;
  priceCents: number;
  maxServices: number;
  maxBookingsPerMonth: number;
  audience: string;
};

export const PLANS: readonly Plan[] = [
  {
    key: "esencial",
    name: "Esencial",
    priceCents: 900,
    maxServices: 5,
    maxBookingsPerMonth: 80,
    audience: "Una carta corta: unos pocos servicios y pocas citas al mes.",
  },
  {
    key: "pro",
    name: "Pro",
    priceCents: 1900,
    maxServices: 15,
    maxBookingsPerMonth: 300,
    audience: "Una carta amplia, con más servicios y más citas al mes.",
  },
  {
    key: "estudio",
    name: "Estudio",
    priceCents: 3900,
    maxServices: 50,
    maxBookingsPerMonth: 1000,
    audience: "Varios puestos o una carta larga, con muchas citas al mes.",
  },
];

export function isPlanKey(value: string | null | undefined): value is PlanKey {
  return typeof value === "string" && (PLAN_KEYS as readonly string[]).includes(value);
}

export function planByKey(key: string | null | undefined): Plan | null {
  return PLANS.find((plan) => plan.key === key) ?? null;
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
