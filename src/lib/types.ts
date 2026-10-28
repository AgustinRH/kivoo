export const NICHES = ["PET", "TATTOO", "EDUCATION", "SALON"] as const;

export type NicheName = (typeof NICHES)[number];

export function isNicheName(value: string | null): value is NicheName {
  return value !== null && (NICHES as readonly string[]).includes(value);
}

export type PublicTenant = {
  id: string;
  name: string;
  slug: string;
  niche: NicheName;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  depositsEnabled: boolean;
};

export type AdminTenant = PublicTenant & {
  subscriptionStatus: string;
  planKey: string;
  trialEndsAt: string | null;
  bookingsOpen: boolean;
  maxServices: number;
  maxBookingsPerMonth: number;
  serviceCount: number;
  monthlyBookingCount: number;
};

export type ServiceDto = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  depositCents: number;
  currency: string;
  isActive: boolean;
};

export type BookingStatusName =
  | "PENDING"
  | "CONFIRMED"
  | "CANCELLED"
  | "COMPLETED"
  | "NO_SHOW";

export type DepositStatusName =
  | "NOT_REQUIRED"
  | "PENDING"
  | "PAID"
  | "REFUNDED"
  | "FAILED";

export type BookingDto = {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  startsAt: string;
  endsAt: string;
  status: BookingStatusName;
  depositStatus: DepositStatusName;
  depositCents: number;
  currency: string;
  serviceName: string;
  customFields: unknown;
  notes: string | null;
  createdAt: string;
};

export type BookingReceipt = {
  id: string;
  customerName: string;
  startsAt: string;
  endsAt: string;
  status: BookingStatusName;
  depositStatus: DepositStatusName;
  depositCents: number;
  currency: string;
  serviceName: string;
};

export type CreatedTenant = PublicTenant & {
  adminKey: string;
};
