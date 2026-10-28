import { Suspense } from "react";
import { LegacyRedirect } from "@/components/legacy-redirect";

export default function LegacyTenantPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">Abriendo el espacio…</p>}>
      <LegacyRedirect />
    </Suspense>
  );
}
