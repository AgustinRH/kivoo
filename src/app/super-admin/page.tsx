import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NICHE_LABEL, SUBSCRIPTION_LABEL } from "@/lib/format";
import { subscriptionAcceptsBookings } from "@/lib/subscription";
import { db, prisma } from "@/server/prisma";
import { getSession } from "@/server/session";

export default function SuperAdminPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-3xl px-4 py-10 text-sm text-muted-foreground">Cargando negocios…</main>}>
      <SuperAdminList />
    </Suspense>
  );
}

async function SuperAdminList() {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") redirect("/login?error=forbidden");

  const tenants = await db(() =>
    prisma.tenant.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        users: { select: { email: true, role: true } },
        _count: { select: { services: true, bookings: true } },
      },
    }),
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Superadmin</p>
          <h1 className="text-2xl font-medium tracking-tight">Negocios</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/super-admin/clientes" className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
            Clientes
          </Link>
          <Link href="/super-admin/solicitudes" className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
            Solicitudes
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
            Ver la página
          </Link>
          <Link href="/super-admin/nuevo" className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">
            Añadir negocio
          </Link>
        </div>
      </div>
      {tenants.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay negocios.</p> : null}
      <ul className="flex flex-col divide-y rounded-xl border">
        {tenants.map((tenant) => {
          const owner = tenant.users.find((user) => user.role === "TENANT_OWNER");
          const open = subscriptionAcceptsBookings(tenant);
          return (
            <li key={tenant.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">{tenant.name}</p>
                <p className="text-xs text-muted-foreground">
                  /{tenant.slug} · {NICHE_LABEL[tenant.niche]} · {SUBSCRIPTION_LABEL[tenant.subscriptionStatus] ?? tenant.subscriptionStatus}
                  {open ? "" : " · citas bloqueadas"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {owner ? owner.email : "Sin dueño"} · {tenant._count.services} servicios · {tenant._count.bookings} reservas
                </p>
              </div>
              <Link href={`/super-admin/${tenant.slug}`} className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline">
                Gestionar
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
