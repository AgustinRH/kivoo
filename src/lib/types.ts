export const PUBLIC_NICHES = ["AESTHETICS", "BARBER", "TATTOO", "PHOTO", "TRAINING", "DETAILING"] as const;

export const NICHES = [...PUBLIC_NICHES, "PET", "EDUCATION", "SALON"] as const;

export type PublicNicheName = (typeof PUBLIC_NICHES)[number];

export type NicheName = (typeof NICHES)[number];

export const SUBSCRIPTION_STATUSES = ["TRIALING", "ACTIVE", "PAST_DUE", "CANCELED", "INCOMPLETE"] as const;

export type SubscriptionStatusName = (typeof SUBSCRIPTION_STATUSES)[number];

export function isNicheName(value: string | null): value is NicheName {
  return value !== null && (NICHES as readonly string[]).includes(value);
}

export function isPublicNiche(value: string | null): value is PublicNicheName {
  return value !== null && (PUBLIC_NICHES as readonly string[]).includes(value);
}

export type PublicTenant = {
  id: string;
  name: string;
  slug: string;
  niche: NicheName;
  logoUrl: string | null;
  address: string | null;
  headerText: string;
  googleMapsUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  depositsEnabled: boolean;
};

export type BookingRules = {
  minNoticeMinutes: number;
  bookingWindowDays: number;
  slotIntervalMinutes: number;
  breakMinutes: number;
};

export type AdminTenant = PublicTenant & BookingRules & {
  subscriptionStatus: string;
  planKey: string;
  trialEndsAt: string | null;
  bookingsOpen: boolean;
  hasStripeCustomer: boolean;
  listed: boolean;
  maxServices: number;
  maxBookingsPerMonth: number;
  serviceCount: number;
  monthlyBookingCount: number;
};

export type ManagedTenant = {
  id: string;
  name: string;
  slug: string;
  niche: NicheName;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  depositsEnabled: boolean;
  planKey: string;
  subscriptionStatus: SubscriptionStatusName;
  trialEndsAt: string | null;
  bookingsOpen: boolean;
  hasStripeCustomer: boolean;
  maxServices: number;
  maxBookingsPerMonth: number;
  serviceCount: number;
  bookingCount: number;
  owner: { name: string; email: string } | null;
};

export type ServiceDto = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  durationMode: "FIXED" | "RANGE";
  durationMinMinutes: number | null;
  durationMaxMinutes: number | null;
  durationStepMinutes: number | null;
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
  customerEmail: string | null;
  customerPhone: string | null;
  walkIn: boolean;
  startsAt: string;
  endsAt: string;
  status: BookingStatusName;
  depositStatus: DepositStatusName;
  depositCents: number;
  priceCents: number;
  currency: string;
  serviceName: string;
  serviceId: string;
  staffId: string | null;
  staffName: string | null;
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
  staffName: string | null;
  cancelToken: string;
  tenantName: string;
};

export type CreatedTenant = PublicTenant & {
  adminKey: string;
};
