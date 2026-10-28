import type { Booking, Service, Tenant } from "@prisma/client";
import { subscriptionAcceptsBookings } from "@/lib/subscription";
import type {
  AdminTenant,
  BookingDto,
  BookingReceipt,
  PublicTenant,
  ServiceDto,
} from "@/lib/types";

type BookingWithService = Booking & {
  service: Pick<Service, "name" | "currency">;
  tenant?: { name: string };
};

export function toPublicTenant(tenant: Tenant): PublicTenant {
  return {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    niche: tenant.niche,
    logoUrl: tenant.logoUrl,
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
    minNoticeMinutes: tenant.minNoticeMinutes,
    bookingWindowDays: tenant.bookingWindowDays,
    slotIntervalMinutes: tenant.slotIntervalMinutes,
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
    currency: booking.service.currency,
    serviceName: booking.service.name,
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
    cancelToken: booking.cancelToken,
    tenantName: booking.tenant?.name ?? "",
  };
}
