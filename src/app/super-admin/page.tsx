import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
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
      include: { users: { select: { email: true, role: true } } },
    }),
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div>
        <p className="text-sm text-muted-foreground">Superadmin</p>
        <h1 className="text-2xl font-medium tracking-tight">Negocios</h1>
      </div>
      <ul className="flex flex-col divide-y rounded-xl border">
        {tenants.map((tenant) => {
          const owner = tenant.users.find((user) => user.role === "TENANT_OWNER");
          return (
            <li key={tenant.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-medium">{tenant.name}</p>
                <p className="text-xs text-muted-foreground">
                  /{tenant.slug}
                  {owner ? ` · ${owner.email}` : " · sin dueño"}
                </p>
              </div>
              <Link href={`/dashboard/${tenant.slug}`} className="text-sm font-medium underline-offset-4 hover:underline">
                Abrir panel
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
