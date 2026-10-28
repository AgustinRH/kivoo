import { Suspense } from "react";
import { SuccessScreen } from "@/components/success-screen";

export default function SuccessPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-xl px-4 py-10 text-sm text-muted-foreground">Cargando la reserva…</p>}>
      <SuccessScreen />
    </Suspense>
  );
}
