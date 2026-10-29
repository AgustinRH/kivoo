import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientHome } from "@/components/client-home";
import { PRIVATE_ROBOTS } from "@/lib/seo";
import { listClientHome } from "@/server/account";
import { listCatalog } from "@/server/catalog";

export const metadata: Metadata = {
  title: "Mis citas",
  robots: PRIVATE_ROBOTS,
};

export default function ClientAccountPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-4 py-8 text-sm text-muted-foreground">Cargando tus citas…</main>}>
      <ClientAccount />
    </Suspense>
  );
}

async function ClientAccount() {
  const [home, catalog] = await Promise.all([listClientHome(), listCatalog()]);
  return <ClientHome initialHome={home} initialCatalog={catalog.venues} />;
}
