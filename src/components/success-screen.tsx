"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BookingStatusBadge, DepositStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAccountSession } from "@/components/use-account-session";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { buildIcs, googleCalendarUrl } from "@/lib/calendar-file";
import { formatCents, formatDateTime } from "@/lib/format";
import type { BookingReceipt } from "@/lib/types";

export function SuccessScreen() {
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug") ?? "";
  const bookingId = searchParams.get("booking") ?? "";
  const account = useAccountSession();
  const [booking, setBooking] = useState<BookingReceipt | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug || !bookingId) return;
    let active = true;
    void apiFetch<BookingReceipt>(`/api/tenants/${slug}/bookings/${bookingId}`)
      .then((next) => {
        if (!active) return;
        setBooking(next);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(caught instanceof ApiClientError ? caught.message : "No se pudo cargar la reserva");
      });
    return () => {
      active = false;
    };
  }, [slug, bookingId]);

  const confirmed = booking?.status === "CONFIRMED" || booking?.status === "COMPLETED";

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle>{confirmed ? "¡Reserva confirmada!" : "Reserva registrada"}</CardTitle>
          <CardDescription>
            {booking?.depositStatus === "PENDING"
              ? "El anticipo sigue pendiente hasta que Stripe lo confirme en el servidor."
              : "Gracias. Estos son los datos de la cita."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          {error ? (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          ) : null}
          {!slug || !bookingId ? <p>No hay una reserva que mostrar.</p> : null}
          {booking ? (
            <>
              <p>
                <span className="font-medium">{booking.customerName}</span> · {booking.serviceName}
                {booking.staffName ? ` · ${booking.staffName}` : ""}
              </p>
              <p>{formatDateTime(booking.startsAt)}</p>
              <div className="flex flex-wrap gap-2">
                <BookingStatusBadge status={booking.status} />
                <DepositStatusBadge status={booking.depositStatus} />
              </div>
              {booking.depositCents > 0 ? <p>Anticipo {formatCents(booking.depositCents, booking.currency)}</p> : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a
                      href={googleCalendarUrl(calendarEvent(booking, slug))}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  Añadir a Google Calendar
                </Button>
                <Button type="button" variant="outline" onClick={() => downloadIcs(booking, slug)}>
                  Descargar cita (.ics)
                </Button>
              </div>
              {account?.role === "CLIENT" ? (
                <Button nativeButton={false} render={<Link href="/cuenta?tab=citas" />} variant="outline">
                  Ver en mis citas
                </Button>
              ) : account === null ? (
                <Button nativeButton={false} render={<Link href={`/cuenta/alta?cita=${booking.cancelToken}`} />} variant="outline">
                  Guardar en mi cuenta
                </Button>
              ) : null}
              {booking.status === "PENDING" || booking.status === "CONFIRMED" ? (
                <Button nativeButton={false} render={<Link href={`/cita/${booking.cancelToken}`} />} variant="outline">
                  Anular esta cita
                </Button>
              ) : null}
            </>
          ) : null}
          {slug ? (
            <Button nativeButton={false} render={<Link href={`/${slug}`} />} variant="outline">
              Volver al espacio
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}

function calendarEvent(booking: BookingReceipt, slug: string) {
  const place = booking.tenantName || slug;
  const title = `${booking.serviceName} en ${place}`;
  const description = `Cita en ${place}.`;
  return { title, startsAt: booking.startsAt, endsAt: booking.endsAt, description };
}

function downloadIcs(booking: BookingReceipt, slug: string) {
  const event = calendarEvent(booking, slug);
  const file = buildIcs({ id: booking.id, ...event });
  const blob = new Blob([file], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "cita-kivoo.ics";
  link.click();
  URL.revokeObjectURL(url);
}
