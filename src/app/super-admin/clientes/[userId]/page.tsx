import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminClientEditor, type AdminBookingDraft } from "@/components/admin-client-editor";
import { NICHE_FIELDS } from "@/lib/custom-fields";
import { DEPOSIT_STATUS_LABEL, NICHE_LABEL, formatCents, formatDateTime } from "@/lib/format";
import { madridDate, madridTime } from "@/lib/time";
import type { NicheName } from "@/lib/types";
import { db, prisma } from "@/server/prisma";
import { getSession } from "@/server/session";

type Context = { params: Promise<{ userId: string }> };

export default function ClientDetailPage({ params }: Context) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-3xl px-4 py-10 text-sm text-muted-foreground">Cargando cliente…</main>}>
      <ClientDetail params={params} />
    </Suspense>
  );
}

function fieldDraft(niche: NicheName, value: unknown): AdminBookingDraft["fields"] {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return NICHE_FIELDS[niche].map((field) => {
    const entry = record[field.name];
    if (field.kind === "boolean") return { name: field.name, label: field.label, kind: field.kind, value: entry === true };
    return { name: field.name, label: field.label, kind: field.kind, value: entry == null || entry === "" ? "" : String(entry) };
  });
}

async function ClientDetail({ params }: Context) {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") redirect("/login?error=forbidden");
  const { userId } = await params;

  const client = await db(() =>
    prisma.user.findFirst({
      where: { id: userId, role: "CLIENT" },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        updatedAt: true,
        favorites: {
          orderBy: { createdAt: "desc" },
          select: { createdAt: true, tenant: { select: { id: true, name: true, slug: true, niche: true } } },
        },
        clientBookings: {
          orderBy: { startsAt: "desc" },
          select: {
            id: true,
            customerName: true,
            customerPhone: true,
            startsAt: true,
            endsAt: true,
            status: true,
            depositCents: true,
            depositStatus: true,
            notes: true,
            customFields: true,
            walkIn: true,
            tenant: { select: { name: true, slug: true, niche: true } },
            service: { select: { name: true, currency: true } },
            staff: { select: { name: true } },
          },
        },
      },
    }),
  );
  if (!client) notFound();

  const paid = client.clientBookings.filter((booking) => booking.depositStatus === "PAID");
  const currency = client.clientBookings.find((booking) => booking.depositCents > 0)?.service.currency ?? "eur";
  const bookings: AdminBookingDraft[] = client.clientBookings.map((booking) => ({
    id: booking.id,
    customerName: booking.customerName,
    customerPhone: booking.customerPhone ?? "",
    notes: booking.notes ?? "",
    status: booking.status,
    depositStatus: booking.depositStatus,
    depositCents: booking.depositCents,
    currency: booking.service.currency,
    date: madridDate(booking.startsAt),
    time: madridTime(booking.startsAt),
    serviceName: booking.service.name,
    tenantName: booking.tenant.name,
    summary: [
      `/${booking.tenant.slug}`,
      NICHE_LABEL[booking.tenant.niche],
      booking.walkIn ? "en el local" : "",
      booking.staff?.name ?? "",
      booking.depositCents > 0 ? `${DEPOSIT_STATUS_LABEL[booking.depositStatus]} · ${formatCents(booking.depositCents, booking.service.currency)}` : DEPOSIT_STATUS_LABEL[booking.depositStatus],
      `${formatDateTime(booking.startsAt)}–${madridTime(booking.endsAt)}`,
    ].filter(Boolean).join(" · "),
    fields: fieldDraft(booking.tenant.niche, booking.customFields),
  }));

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div>
        <p className="text-sm text-muted-foreground">Cliente</p>
        <h1 className="text-2xl font-medium tracking-tight">{client.name}</h1>
        <Link href="/super-admin/clientes" className="mt-2 inline-flex text-sm text-muted-foreground underline-offset-4 hover:underline">
          Volver a los clientes
        </Link>
      </div>
      <AdminClientEditor
        id={client.id}
        name={client.name}
        email={client.email}
        createdAt={formatDateTime(client.createdAt)}
        updatedAt={formatDateTime(client.updatedAt)}
        paidLabel={paid.length === 0 ? "ninguno" : `${paid.length} · ${formatCents(paid.reduce((sum, booking) => sum + booking.depositCents, 0), currency)}`}
        favorites={client.favorites.map((favorite) => ({
          tenantId: favorite.tenant.id,
          name: favorite.tenant.name,
          slug: favorite.tenant.slug,
          niche: NICHE_LABEL[favorite.tenant.niche],
          savedAt: formatDateTime(favorite.createdAt),
        }))}
        bookings={bookings}
      />
    </main>
  );
}
