"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { BookingStatusBadge, DepositStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_FIELDS } from "@/lib/custom-fields";
import { BOOKING_STATUS_LABEL, formatCents, formatDateTime } from "@/lib/format";
import { madridDate } from "@/lib/time";
import type { AdminTenant, BookingDto, BookingStatusName, NicheName } from "@/lib/types";

export function AgendaPanel() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const [tenant, setTenant] = useState<AdminTenant | null>(null);
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    const query = new URLSearchParams();
    if (status) query.set("status", status);
    if (date) query.set("date", date);
    void Promise.all([
      apiFetch<AdminTenant>(`/api/tenants/${slug}`),
      apiFetch<{ bookings: BookingDto[] }>(`/api/tenants/${slug}/bookings?${query.toString()}`),
    ])
      .then(([nextTenant, nextBookings]) => {
        if (!active) return;
        setTenant(nextTenant);
        setBookings(nextBookings.bookings);
        setError(null);
        setLoadedKey(`${status}:${date}`);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(caught instanceof ApiClientError ? caught.message : "No se pudo cargar la agenda");
        setLoadedKey(`${status}:${date}`);
      });
    return () => {
      active = false;
    };
  }, [slug, status, date]);

  async function setBookingStatus(bookingId: string, nextStatus: "CANCELLED" | "COMPLETED") {
    setBusyId(bookingId);
    setError(null);
    setNotice(null);
    try {
      const updated = await apiFetch<BookingDto>(`/api/tenants/${slug}/bookings/${bookingId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setBookings((current) => current.map((booking) => (booking.id === bookingId ? updated : booking)));
      setNotice(nextStatus === "CANCELLED" ? "Reserva cancelada." : "Reserva marcada como completada.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo actualizar la reserva");
    } finally {
      setBusyId(null);
    }
  }

  const loading = loadedKey !== `${status}:${date}`;
  const visible = bookings.filter((booking) => (date ? madridDate(new Date(booking.startsAt)) === date : true));

  return (
    <main className="flex flex-col gap-4 px-4 py-6">
      <div>
        <p className="text-sm text-muted-foreground">Agenda</p>
        <h1 className="text-2xl font-medium tracking-tight">{tenant?.name ?? slug}</h1>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="flex flex-col gap-1 text-sm">
          Fecha
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Estado
          <select
            className="h-8 rounded-lg border bg-background px-2 text-sm"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Todos</option>
            {(Object.keys(BOOKING_STATUS_LABEL) as BookingStatusName[]).map((item) => (
              <option key={item} value={item}>
                {BOOKING_STATUS_LABEL[item]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
      {loading ? <p className="text-sm text-muted-foreground">Cargando citas…</p> : null}
      <Card>
        <CardHeader>
          <CardTitle>Citas</CardTitle>
          <CardDescription>El anticipo cobrado solo aparece cuando Stripe lo confirma.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!loading && visible.length === 0 ? <p className="text-sm text-muted-foreground">No hay citas con ese filtro.</p> : null}
          {visible.map((booking) => (
            <article key={booking.id} className="rounded-lg bg-muted px-3 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  {booking.customerName} · {booking.serviceName}
                </p>
                <div className="flex gap-2">
                  <BookingStatusBadge status={booking.status} />
                  <DepositStatusBadge status={booking.depositStatus} />
                </div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatDateTime(booking.startsAt)} · {booking.customerEmail}
                {booking.customerPhone ? ` · ${booking.customerPhone}` : ""}
                {booking.depositCents > 0 ? ` · ${formatCents(booking.depositCents, booking.currency)}` : ""}
                {booking.depositStatus === "PAID" ? " · depósito pagado" : ""}
              </p>
              {tenant ? <p className="mt-2 text-xs text-muted-foreground">{describeFields(tenant.niche, booking.customFields)}</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busyId === booking.id || booking.status === "COMPLETED" || booking.status === "CANCELLED"}
                  onClick={() => void setBookingStatus(booking.id, "COMPLETED")}
                >
                  Completar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={busyId === booking.id || booking.status === "CANCELLED"}
                  onClick={() => void setBookingStatus(booking.id, "CANCELLED")}
                >
                  Cancelar
                </Button>
              </div>
            </article>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}

function describeFields(niche: NicheName, value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  return NICHE_FIELDS[niche]
    .filter((field) => record[field.name] !== undefined && record[field.name] !== "")
    .map((field) => {
      const entry = record[field.name];
      const text = typeof entry === "boolean" ? (entry ? "sí" : "no") : String(entry);
      return `${field.label}: ${text}`;
    })
    .join(" · ");
}
