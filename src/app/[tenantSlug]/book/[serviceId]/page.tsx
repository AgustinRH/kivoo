import { Suspense } from "react";
import { BookService } from "@/components/book-service";

export default function BookServicePage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">Cargando la reserva…</p>}>
      <BookService />
    </Suspense>
  );
}
