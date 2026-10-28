import { Suspense } from "react";
import { CancelBooking } from "@/components/cancel-booking";

export default function CancelBookingPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-xl px-4 py-10 text-sm text-muted-foreground">Cargando la cita…</p>}>
      <CancelBooking />
    </Suspense>
  );
}
