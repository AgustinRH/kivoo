import { Suspense } from "react";
import type { Metadata } from "next";
import { ClientRegisterForm } from "@/components/client-register-form";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Crear cuenta",
  robots: PRIVATE_ROBOTS,
};

export default function ClientRegisterPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-md px-4 py-12 text-sm text-muted-foreground">Cargando…</main>}>
      <ClientRegisterForm />
    </Suspense>
  );
}
