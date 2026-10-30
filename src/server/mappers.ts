import type { Booking, Service, Tenant } from "@prisma/client";
import { sessionPriceCents } from "@/lib/service-duration";
import { subscriptionAcceptsBookings } from "@/lib/subscription";
import type {
  AdminTenant,
  BookingDto,
  BookingReceipt,
  PublicTenant,
  ServiceDto,
} from "@/lib/types";

type BookingWithService = Booking & {
  service: Pick<Service, "name" | "currency" | "priceCents" | "durationMode" | "durationMinutes" | "durationMinMinutes">;
  staff?: { name: string } | null;
  tenant?: { name: string };
};

export function toPublicTenant(tenant: Tenant): PublicTenant {
  return {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    niche: tenant.niche,
    logoUrl: tenant.logoUrl,
    address: tenant.address,
    headerText: tenant.headerText,
    googleMapsUrl: tenant.googleMapsUrl,
    primaryColor: tenant.primaryColor,
    secondaryColor: tenant.secondaryColor,
    accentColor: tenant.accentColor,
    depositsEnabled: tenant.depositsEnabled,
  };
}

export function toAdminTenant(
  tenant: Tenant,
  counts: { serviceCount: number; monthlyBookingCount: number },
): AdminTenant {
  return {
    ...toPublicTenant(tenant),
    subscriptionStatus: tenant.subscriptionStatus,
    planKey: tenant.planKey,
    trialEndsAt: tenant.trialEndsAt?.toISOString() ?? null,
    bookingsOpen: subscriptionAcceptsBookings(tenant),
    hasStripeCustomer: Boolean(tenant.stripeCustomerId),
    listed: tenant.listed,
    minNoticeMinutes: tenant.minNoticeMinutes,
    bookingWindowDays: tenant.bookingWindowDays,
    slotIntervalMinutes: tenant.slotIntervalMinutes,
    breakMinutes: tenant.breakMinutes,
    maxServices: tenant.maxServices,
    maxBookingsPerMonth: tenant.maxBookingsPerMonth,
    serviceCount: counts.serviceCount,
    monthlyBookingCount: counts.monthlyBookingCount,
  };
}

export function toServiceDto(service: Service): ServiceDto {
  return {
    id: service.id,
    name: service.name,
    description: service.description,
    durationMinutes: service.durationMinutes,
    durationMode: service.durationMode,
    durationMinMinutes: service.durationMinMinutes,
    durationMaxMinutes: service.durationMaxMinutes,
    durationStepMinutes: service.durationStepMinutes,
    priceCents: service.priceCents,
    depositCents: service.depositCents,
    currency: service.currency,
    isActive: service.isActive,
  };
}

export function toBookingDto(booking: BookingWithService): BookingDto {
  return {
    id: booking.id,
    customerName: booking.customerName,
    customerEmail: booking.customerEmail,
    customerPhone: booking.customerPhone,
    walkIn: booking.walkIn,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    status: booking.status,
    depositStatus: booking.depositStatus,
    depositCents: booking.depositCents,
    priceCents: sessionPriceCents(booking.service, Math.max(1, Math.round((booking.endsAt.getTime() - booking.startsAt.getTime()) / 60_000))),
    currency: booking.service.currency,
    serviceName: booking.service.name,
    serviceId: booking.serviceId,
    staffId: booking.staffId,
    staffName: booking.staff?.name ?? null,
    customFields: booking.customFields,
    notes: booking.notes,
    createdAt: booking.createdAt.toISOString(),
  };
}

export function toBookingReceipt(booking: BookingWithService): BookingReceipt {
  return {
    id: booking.id,
    customerName: booking.customerName,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    status: booking.status,
    depositStatus: booking.depositStatus,
    depositCents: booking.depositCents,
    currency: booking.service.currency,
    serviceName: booking.service.name,
    staffName: booking.staff?.name ?? null,
    cancelToken: booking.cancelToken,
    tenantName: booking.tenant?.name ?? "",
  };
}
