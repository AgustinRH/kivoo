"use client";

import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex max-w-lg flex-col gap-3 px-4 py-16">
      <h1 className="text-xl font-medium">No se pudo mostrar esta página</h1>
      <p className="text-sm text-muted-foreground">{error.message || "Error inesperado."}</p>
      <Button type="button" onClick={reset} className="w-fit">
        Reintentar
      </Button>
    </main>
  );
}
