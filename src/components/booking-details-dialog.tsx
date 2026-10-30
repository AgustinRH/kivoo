"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { BookingDto } from "@/lib/types";

export function BookingDetailsDialog({
  slug,
  booking,
  open,
  onOpenChange,
  onSaved,
}: {
  slug: string;
  booking: BookingDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (booking: BookingDto) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!booking) return;
    setName(booking.customerName);
    setPhone(booking.customerPhone ?? "");
    setNotes(booking.notes ?? "");
    setError(null);
  }, [booking]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!booking) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await apiFetch<BookingDto>(`/api/tenants/${slug}/bookings/${booking.id}`, {
        method: "PATCH",
        body: JSON.stringify({ customerName: name, customerPhone: phone, notes }),
      });
      onSaved(updated);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo guardar la cita");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Popup className="fixed bottom-0 left-0 z-50 max-h-[92dvh] w-full overflow-y-auto rounded-t-xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-card-foreground shadow-lg ring-1 ring-foreground/10 sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(28rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
          <Dialog.Title className="text-base font-medium">Corregir cita</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            Cambia el nombre, el teléfono o la nota. La hora, el servicio y quién atiende se quedan igual.
          </Dialog.Description>
          {booking ? (
            <form className="mt-4 flex flex-col gap-3" onSubmit={(event) => void save(event)}>
              <label className="flex flex-col gap-1 text-sm">
                Nombre
                <Input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Teléfono
                <Input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Nota
                <Input value={notes} onChange={(event) => setNotes(event.target.value)} />
              </label>
              {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={saving || name.trim().length < 2}>
                  {saving ? "Guardando…" : "Guardar"}
                </Button>
                <Dialog.Close className={buttonVariants({ variant: "outline" })}>Cerrar</Dialog.Close>
              </div>
            </form>
          ) : null}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
