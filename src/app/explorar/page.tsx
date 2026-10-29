import type { Metadata } from "next";
import { Suspense } from "react";
import { ExploreCatalog } from "@/components/explore-catalog";
import { listCatalog } from "@/server/catalog";

export const metadata: Metadata = {
  title: "Explorar",
  description: "Locales con reserva en Kivoo. Entra como cliente para guardar favoritos y ver tus citas.",
};

export default function ExplorePage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-4 py-8 text-sm text-muted-foreground">Cargando locales…</main>}>
      <ExploreList />
    </Suspense>
  );
}

async function ExploreList() {
  const catalog = await listCatalog();
  return <ExploreCatalog venues={catalog.venues} />;
}
