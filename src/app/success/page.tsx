import { Suspense } from "react";
import type { Metadata } from "next";
import { SuccessScreen } from "@/components/success-screen";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Reserva confirmada",
  robots: PRIVATE_ROBOTS,
};

export default function SuccessPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-xl px-4 py-10 text-sm text-muted-foreground">Cargando la reserva…</p>}>
      <SuccessScreen />
    </Suspense>
  );
}
