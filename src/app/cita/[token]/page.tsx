import { Suspense } from "react";
import type { Metadata } from "next";
import { CancelBooking } from "@/components/cancel-booking";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Tu cita",
  robots: PRIVATE_ROBOTS,
};

export default function CancelBookingPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-xl px-4 py-10 text-sm text-muted-foreground">Cargando la cita…</p>}>
      <CancelBooking />
    </Suspense>
  );
}
