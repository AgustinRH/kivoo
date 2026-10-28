"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { BOOKING_STATUS_LABEL, formatCents, formatDateTime } from "@/lib/format";

type CancelView = {
  tenantName: string;
  serviceName: string;
  startsAt: string;
  status: keyof typeof BOOKING_STATUS_LABEL;
  depositStatus: string;
  depositCents: number;
  currency: string;
  canCancel: boolean;
};

export function CancelBooking() {
  const params = useParams<{ token: string }>();
  const token = params.token ?? "";
  const [booking, setBooking] = useState<CancelView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    void apiFetch<CancelView>(`/api/cita/${token}`)
      .then((next) => {
        if (!active) return;
        setBooking(next);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(caught instanceof ApiClientError ? caught.message : "No se pudo cargar la cita");
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function cancel() {
    setPending(true);
    setError(null);
    try {
      const next = await apiFetch<CancelView>(`/api/cita/${token}`, { method: "POST" });
      setBooking(next);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo anular la cita");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle>{booking?.status === "CANCELLED" ? "Cita anulada" : "Anular cita"}</CardTitle>
          <CardDescription>
            {booking ? `${booking.tenantName} · ${booking.serviceName}` : "Cargando la cita…"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          {error ? <p role="alert" className="text-destructive">{error}</p> : null}
          {booking ? (
            <>
              <p>{formatDateTime(booking.startsAt)}</p>
              <p>Estado: {BOOKING_STATUS_LABEL[booking.status] ?? booking.status}</p>
              {booking.depositCents > 0 ? <p>Anticipo {formatCents(booking.depositCents, booking.currency)}</p> : null}
              {booking.depositStatus === "PAID" ? (
                <p>Si anulas la cita, el anticipo ya cobrado no se devuelve desde esta página. Lo gestiona el negocio.</p>
              ) : null}
              {booking.canCancel ? (
                <Button type="button" variant="destructive" className="w-fit" disabled={pending} onClick={() => void cancel()}>
                  {pending ? "Anulando…" : "Anular cita"}
                </Button>
              ) : null}
            </>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}
