import { Suspense } from "react";
import type { Metadata } from "next";
import { BookService } from "@/components/book-service";
import { loadPublicService } from "@/server/public-site";

type PageProps = { params: Promise<{ tenantSlug: string; serviceId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { tenantSlug, serviceId } = await params;
  const service = await loadPublicService(tenantSlug, serviceId);
  if (!service) return { title: "Reserva", robots: { index: false, follow: false } };
  return {
    title: { absolute: `Reservar ${service.name} en ${service.tenant.name}` },
    robots: { index: false, follow: true },
  };
}

export default function BookServicePage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">Cargando la reserva…</p>}>
      <BookService />
    </Suspense>
  );
}
