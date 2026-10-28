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
import { madridDate, madridTime, timeFromMinutes, todayInBusinessZone } from "@/lib/time";
import type { AdminTenant, BookingDto, BookingStatusName, NicheName, ServiceDto } from "@/lib/types";

type TenantSummary = {
  todayCount: number;
  monthRevenueCents: number;
  currency: string;
  occupancyPercent: number | null;
};

export function AgendaPanel() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const today = todayInBusinessZone();
  const [tenant, setTenant] = useState<AdminTenant | null>(null);
  const [services, setServices] = useState<ServiceDto[]>([]);
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [status, setStatus] = useState("");
  const [date, setDate] = useState(today);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [time, setTime] = useState(deskTime);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [summary, setSummary] = useState<TenantSummary | null>(null);
  const [summaryVersion, setSummaryVersion] = useState(0);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void apiFetch<{ services: ServiceDto[] }>(`/api/tenants/${slug}/services`)
      .then((next) => {
        if (!active) return;
        const activeServices = next.services
          .filter((service) => service.isActive)
          .sort((left, right) => left.durationMinutes - right.durationMinutes || left.name.localeCompare(right.name, "es"));
        setServices(activeServices);
        setServiceId((current) => current || activeServices[0]?.id || "");
      })
      .catch(() => {
        if (active) setServices([]);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void apiFetch<TenantSummary>(`/api/tenants/${slug}/summary`)
      .then((next) => {
        if (active) setSummary(next);
      })
      .catch(() => {
        if (active) setSummary(null);
      });
    return () => {
      active = false;
    };
  }, [slug, summaryVersion]);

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

  async function setBookingStatus(bookingId: string, nextStatus: "CANCELLED" | "COMPLETED" | "NO_SHOW") {
    setBusyId(bookingId);
    setError(null);
    setNotice(null);
    try {
      const updated = await apiFetch<BookingDto>(`/api/tenants/${slug}/bookings/${bookingId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setBookings((current) => current.map((booking) => (booking.id === bookingId ? updated : booking)));
      setSummaryVersion((current) => current + 1);
      setNotice(
        nextStatus === "CANCELLED"
          ? "Reserva cancelada."
          : nextStatus === "NO_SHOW"
            ? "Reserva marcada como no asistió."
            : "Reserva marcada como completada.",
      );
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo actualizar la reserva");
    } finally {
      setBusyId(null);
    }
  }

  async function addWalkIn(event: React.FormEvent) {
    event.preventDefault();
    const day = date || today;
    setAdding(true);
    setError(null);
    setNotice(null);
    try {
      const created = await apiFetch<BookingDto>(`/api/tenants/${slug}/bookings/walk-in`, {
        method: "POST",
        body: JSON.stringify({
          serviceId,
          customerName: name,
          customerPhone: phone,
          date: day,
          time,
          notes,
        }),
      });
      if (date === day && (!status || status === created.status)) {
        setBookings((current) => [...current, created].sort((left, right) => left.startsAt.localeCompare(right.startsAt)));
      }
      if (!date) setDate(day);
      setName("");
      setPhone("");
      setNotes("");
      setNotice(`${created.customerName} está en la lista.`);
      setSummaryVersion((current) => current + 1);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo añadir a la persona");
    } finally {
      setAdding(false);
    }
  }

  const loading = loadedKey !== `${status}:${date}`;
  const visible = bookings
    .filter((booking) => (date ? madridDate(new Date(booking.startsAt)) === date : true))
    .sort((left, right) => left.startsAt.localeCompare(right.startsAt));
  const withAppointment = visible.filter((booking) => booking.status === "PENDING" || booking.status === "CONFIRMED");
  const dayLabel = date === today ? "hoy" : date ? formatDay(date) : "todas las fechas";

  return (
    <main className="flex flex-col gap-4 px-4 py-6">
      <div>
        <p className="text-sm text-muted-foreground">Agenda</p>
        <h1 className="text-2xl font-medium tracking-tight">{tenant?.name ?? slug}</h1>
      </div>
      <section className="grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-muted px-3 py-3">
          <p className="text-xs text-muted-foreground">Citas de hoy</p>
          <p className="text-2xl font-medium">{summary ? summary.todayCount : "…"}</p>
        </div>
        <div className="rounded-lg bg-muted px-3 py-3">
          <p className="text-xs text-muted-foreground">Ingresos previstos del mes</p>
          <p className="text-2xl font-medium">
            {summary ? formatCents(summary.monthRevenueCents, summary.currency) : "…"}
          </p>
        </div>
        <div className="rounded-lg bg-muted px-3 py-3">
          <p className="text-xs text-muted-foreground">Ocupación del mes</p>
          <p className="text-2xl font-medium">
            {summary
              ? summary.occupancyPercent === null
                ? "—"
                : `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(summary.occupancyPercent)} %`
              : "…"}
          </p>
        </div>
      </section>
      <Card>
        <CardHeader>
          <CardTitle>Añadir en el local</CardTitle>
          <CardDescription>
            Para quien llega sin reserva. Queda confirmada, sin anticipo, y ese hueco deja de salir en la página pública.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-sm text-muted-foreground">Se apunta en la lista de {date ? dayLabel : "hoy"}.</p>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void addWalkIn(event)}>
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              Nombre
              <Input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required minLength={2} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Teléfono
              <Input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="tel" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Hora
              <Input type="time" value={time} onChange={(event) => setTime(event.target.value)} required />
            </label>
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              Servicio
              <select
                className="h-8 rounded-lg border bg-background px-2 text-sm"
                value={serviceId}
                onChange={(event) => setServiceId(event.target.value)}
                required
              >
                {services.length === 0 ? <option value="">Sin servicios activos</option> : null}
                {services.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name} · {service.durationMinutes} min
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              Nota
              <Input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Opcional" />
            </label>
            <Button type="submit" className="sm:col-span-2 sm:w-fit" disabled={adding || services.length === 0}>
              {adding ? "Añadiendo…" : "Añadir a la lista"}
            </Button>
          </form>
        </CardContent>
      </Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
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
        {date !== today ? (
          <Button type="button" variant="outline" onClick={() => setDate(today)}>
            Hoy
          </Button>
        ) : null}
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
      {loading ? <p className="text-sm text-muted-foreground">Cargando citas…</p> : null}
      <Card>
        <CardHeader>
          <CardTitle>{date ? `Lista de ${dayLabel}` : "Todas las citas"}</CardTitle>
          <CardDescription>
            {loading
              ? "Cargando la lista…"
              : `${withAppointment.length} ${withAppointment.length === 1 ? "persona con cita" : "personas con cita"}`}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!loading && visible.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay nadie en esta lista.</p>
          ) : null}
          {visible.map((booking) => (
            <article key={booking.id} className="rounded-lg bg-muted px-3 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-medium tabular-nums">
                    {madridTime(new Date(booking.startsAt))}–{madridTime(new Date(booking.endsAt))}
                  </p>
                  <p className="text-sm font-medium">{booking.customerName}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-md bg-background px-2 py-1 text-xs">{booking.walkIn ? "En el local" : "Reserva"}</span>
                  <BookingStatusBadge status={booking.status} />
                  {booking.depositCents > 0 ? <DepositStatusBadge status={booking.depositStatus} /> : null}
                </div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {booking.serviceName}
                {booking.customerPhone ? ` · ${booking.customerPhone}` : ""}
                {booking.customerEmail ? ` · ${booking.customerEmail}` : ""}
                {booking.depositCents > 0 ? ` · ${formatCents(booking.depositCents, booking.currency)}` : ""}
              </p>
              {booking.notes ? <p className="mt-1 text-xs text-muted-foreground">{booking.notes}</p> : null}
              {tenant ? <p className="mt-2 text-xs text-muted-foreground">{describeFields(tenant.niche, booking.customFields)}</p> : null}
              <p className="sr-only">{formatDateTime(booking.startsAt)}</p>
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
                  variant="outline"
                  disabled={busyId === booking.id || booking.status === "NO_SHOW" || booking.status === "CANCELLED"}
                  onClick={() => void setBookingStatus(booking.id, "NO_SHOW")}
                >
                  No asistió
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

function deskTime(): string {
  const [hour, minute] = madridTime(new Date()).split(":").map(Number);
  return timeFromMinutes(hour * 60 + Math.floor(minute / 5) * 5);
}

function formatDay(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Madrid",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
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
