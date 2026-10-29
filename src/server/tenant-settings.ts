import { normalizeGoogleMapsUrl } from "@/lib/google-maps";
import { verifyAdminKey, hashAdminKey } from "@/server/admin-key";
import { ApiError } from "@/server/http";
import { toAdminTenant } from "@/server/mappers";
import { db, prisma } from "@/server/prisma";
import { monthStart, requireTenantAdmin } from "@/server/tenants";
import type { SessionPayload } from "@/lib/session-token";
import type { TenantSettingsInput } from "@/lib/validators";

export async function updateTenantSettings(slug: string, request: Request, session: SessionPayload, input: TenantSettingsInput) {
  const tenant = await requireTenantAdmin(slug, request);
  const nextPassword = input.newPassword?.trim() ?? "";
  if (nextPassword) {
    if (session.role !== "TENANT_OWNER" || session.tenantId !== tenant.id) {
      throw new ApiError(403, "La contraseña del dueño se cambia desde la administración", "FORBIDDEN");
    }
    const user = await db(() => prisma.user.findUnique({ where: { id: session.sub } }));
    if (!user || !verifyAdminKey(input.currentPassword ?? "", user.passwordHash)) {
      throw new ApiError(401, "La contraseña actual no es correcta", "INVALID_PASSWORD");
    }
    await db(() =>
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: hashAdminKey(nextPassword) },
      }),
    );
  }
  const updated = await db(() =>
    prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        name: input.name,
        logoUrl: input.logoUrl,
        address: input.address?.trim() ? input.address.trim() : null,
        googleMapsUrl: normalizeGoogleMapsUrl(input.googleMapsUrl),
        primaryColor: input.primaryColor,
        secondaryColor: input.secondaryColor,
        accentColor: input.accentColor,
        depositsEnabled: input.depositsEnabled,
        minNoticeMinutes: input.minNoticeMinutes,
        bookingWindowDays: input.bookingWindowDays,
        slotIntervalMinutes: input.slotIntervalMinutes,
      },
    }),
  );
  const [serviceCount, monthlyBookingCount] = await db(() =>
    prisma.$transaction([
      prisma.service.count({ where: { tenantId: updated.id } }),
      prisma.booking.count({
        where: {
          tenantId: updated.id,
          createdAt: { gte: monthStart() },
          status: { not: "CANCELLED" },
        },
      }),
    ]),
  );
  return toAdminTenant(updated, { serviceCount, monthlyBookingCount });
}
