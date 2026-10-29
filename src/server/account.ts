import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { ratingSummaries } from "@/server/reviews";
import { getSession } from "@/server/session";
import type { NicheName } from "@/lib/types";

const UPCOMING = new Set(["PENDING", "CONFIRMED"]);

export async function bookingClient(): Promise<{ clientId: string; email: string } | null> {
  const session = await getSession();
  if (!session || session.role !== "CLIENT") return null;
  return { clientId: session.sub, email: session.email };
}

async function requireClient() {
  const session = await getSession();
  if (!session || session.role !== "CLIENT") {
    throw new ApiError(401, "Entra con tu cuenta de cliente", "UNAUTHORIZED");
  }
  return session;
}

export async function listClientHome() {
  const session = await requireClient();
  const bookings = await db(() =>
    prisma.booking.findMany({
      where: { clientId: session.sub },
      include: {
        service: { select: { name: true } },
        tenant: { select: { name: true, slug: true, niche: true } },
      },
      orderBy: { startsAt: "desc" },
    }),
  );
  const now = Date.now();
  const rows = bookings.map((booking) => ({
    id: booking.id,
    tenantName: booking.tenant.name,
    tenantSlug: booking.tenant.slug,
    niche: booking.tenant.niche as NicheName,
    serviceName: booking.service.name,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    status: booking.status,
    cancelToken: booking.cancelToken,
    upcoming: booking.startsAt.getTime() >= now && UPCOMING.has(booking.status),
  }));
  const upcoming = rows.filter((row) => row.upcoming).sort((left, right) => left.startsAt.localeCompare(right.startsAt));
  const history = rows.filter((row) => !row.upcoming);
  return {
    name: session.name,
    email: session.email,
    favorites: await listFavoriteVenues(session.sub),
    upcoming: upcoming.map(strip),
    history: history.map(strip),
  };
}

export type FavoriteVenue = {
  name: string;
  slug: string;
  niche: NicheName;
  address: string | null;
  accentColor: string;
  ratingAverage: number;
  ratingCount: number;
};

export async function listFavoriteVenues(userId: string): Promise<FavoriteVenue[]> {
  const rows = await db(() =>
    prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        tenant: {
          select: { id: true, name: true, slug: true, niche: true, address: true, accentColor: true },
        },
      },
    }),
  );
  const ratings = await ratingSummaries(rows.map((row) => row.tenant.id));
  return rows.map((row) => {
    const rating = ratings.get(row.tenant.id) ?? { average: 0, count: 0 };
    return {
      name: row.tenant.name,
      slug: row.tenant.slug,
      niche: row.tenant.niche as NicheName,
      address: row.tenant.address,
      accentColor: row.tenant.accentColor,
      ratingAverage: rating.average,
      ratingCount: rating.count,
    };
  });
}

export async function toggleFavorite(slug: string): Promise<{ favorite: boolean }> {
  const session = await requireClient();
  const tenant = await db(() => prisma.tenant.findUnique({ where: { slug }, select: { id: true } }));
  if (!tenant) throw new ApiError(404, "No existe ese local", "NOT_FOUND");
  const where = { userId_tenantId: { userId: session.sub, tenantId: tenant.id } };
  const existing = await db(() => prisma.favorite.findUnique({ where }));
  if (existing) {
    await db(() => prisma.favorite.delete({ where }));
    return { favorite: false };
  }
  await db(() => prisma.favorite.create({ data: { userId: session.sub, tenantId: tenant.id } }));
  return { favorite: true };
}

function strip<T extends { upcoming: boolean }>(row: T) {
  const { upcoming: _upcoming, ...rest } = row;
  return rest;
}

export async function claimBookingForUser(userId: string, email: string, token: string) {
  const booking = await db(() => prisma.booking.findUnique({ where: { cancelToken: token } }));
  if (!booking) throw new ApiError(404, "No existe esa cita", "NOT_FOUND");
  if (booking.clientId === userId) return { saved: true };
  if (booking.clientId) throw new ApiError(409, "Esa cita ya está en otra cuenta", "CLAIMED");
  const bookingEmail = booking.customerEmail?.trim().toLowerCase() ?? "";
  if (!bookingEmail || bookingEmail !== email.toLowerCase()) {
    throw new ApiError(400, "Entra con el email de la cita para guardarla", "EMAIL_MISMATCH");
  }
  await db(() => prisma.booking.update({ where: { id: booking.id }, data: { clientId: userId } }));
  return { saved: true };
}

export async function claimBooking(token: string) {
  const session = await requireClient();
  return claimBookingForUser(session.sub, session.email, token);
}
