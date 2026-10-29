import { cancelTokenSchema } from "@/lib/validators";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";

export type PublicCancelView = {
  tenantName: string;
  serviceName: string;
  staffName: string | null;
  startsAt: string;
  status: string;
  depositStatus: string;
  depositCents: number;
  currency: string;
  canCancel: boolean;
};

function canCancel(status: string, startsAt: Date): boolean {
  return (status === "PENDING" || status === "CONFIRMED") && startsAt.getTime() > Date.now();
}

async function findByToken(token: string) {
  const parsed = cancelTokenSchema.safeParse(token);
  if (!parsed.success) throw new ApiError(404, "No existe esa cita", "NOT_FOUND");
  const booking = await db(() =>
    prisma.booking.findUnique({
      where: { cancelToken: parsed.data },
      include: {
        service: { select: { name: true, currency: true } },
        staff: { select: { name: true } },
        tenant: { select: { name: true } },
      },
    }),
  );
  if (!booking) throw new ApiError(404, "No existe esa cita", "NOT_FOUND");
  return booking;
}

export async function viewCancel(token: string): Promise<PublicCancelView> {
  const booking = await findByToken(token);
  return {
    tenantName: booking.tenant.name,
    serviceName: booking.service.name,
    staffName: booking.staff?.name ?? null,
    startsAt: booking.startsAt.toISOString(),
    status: booking.status,
    depositStatus: booking.depositStatus,
    depositCents: booking.depositCents,
    currency: booking.service.currency,
    canCancel: canCancel(booking.status, booking.startsAt),
  };
}

export async function cancelByToken(token: string): Promise<PublicCancelView> {
  const booking = await findByToken(token);
  if (!canCancel(booking.status, booking.startsAt)) {
    throw new ApiError(409, "Esta cita ya no se puede anular", "INVALID_STATUS");
  }
  await db(() =>
    prisma.booking.update({
      where: { id: booking.id },
      data: { status: "CANCELLED" },
    }),
  );
  return viewCancel(token);
}
