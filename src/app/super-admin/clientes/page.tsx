import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminClientCreate } from "@/components/admin-client-create";
import { formatDateTime } from "@/lib/format";
import { db, prisma } from "@/server/prisma";
import { getSession } from "@/server/session";

export default function ClientsPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-3xl px-4 py-10 text-sm text-muted-foreground">Cargando clientes…</main>}>
      <ClientList />
    </Suspense>
  );
}

async function ClientList() {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") redirect("/login?error=forbidden");

  const clients = await db(() =>
    prisma.user.findMany({
      where: { role: "CLIENT" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        _count: { select: { clientBookings: true, favorites: true } },
        clientBookings: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { customerPhone: true },
        },
      },
    }),
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Superadmin</p>
          <h1 className="text-2xl font-medium tracking-tight">Clientes</h1>
          <p className="mt-1 text-sm text-muted-foreground">Cuentas que reservan y pagan en los comercios.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/super-admin" className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
            Negocios
          </Link>
          <AdminClientCreate />
        </div>
      </div>
      {clients.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay clientes registrados.</p> : null}
      <ul className="flex flex-col divide-y rounded-xl border">
        {clients.map((client) => (
          <li key={client.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">{client.name}</p>
              <p className="text-xs text-muted-foreground">{client.email}</p>
              <p className="text-xs text-muted-foreground">
                Alta {formatDateTime(client.createdAt)}
                {client.clientBookings[0]?.customerPhone ? ` · ${client.clientBookings[0].customerPhone}` : ""}
                {" · "}
                {client._count.clientBookings} {client._count.clientBookings === 1 ? "cita" : "citas"}
                {" · "}
                {client._count.favorites} {client._count.favorites === 1 ? "local guardado" : "locales guardados"}
              </p>
            </div>
            <Link href={`/super-admin/clientes/${client.id}`} className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline">
              Ver detalle
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
