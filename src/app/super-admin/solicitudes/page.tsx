import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db, prisma } from "@/server/prisma";
import { getSession } from "@/server/session";

export default function RequestsPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-3xl px-4 py-10 text-sm text-muted-foreground">Cargando solicitudes…</main>}>
      <RequestList />
    </Suspense>
  );
}

async function RequestList() {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") redirect("/login?error=forbidden");

  const requests = await db(() =>
    prisma.pageCustomization.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div>
        <Link href="/super-admin" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          Volver a negocios
        </Link>
        <h1 className="mt-2 text-2xl font-medium tracking-tight">Solicitudes</h1>
        <p className="mt-1 text-sm text-muted-foreground">Peticiones para personalizar la página de un comercio.</p>
      </div>
      {requests.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay solicitudes.</p> : null}
      <ul className="flex flex-col gap-3">
        {requests.map((request) => (
          <li key={request.id} className="rounded-xl border px-4 py-3">
            <p className="text-sm font-medium">{request.businessName}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {request.contactName} · {request.email}
              {request.phone ? ` · ${request.phone}` : ""}
              {request.pageAddress ? ` · ${request.pageAddress}` : ""}
            </p>
            <p className="mt-2 text-sm whitespace-pre-wrap">{request.message}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              {new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" }).format(request.createdAt)}
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
