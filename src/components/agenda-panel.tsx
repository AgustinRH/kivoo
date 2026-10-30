"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AvailableSlotsDialog } from "@/components/available-slots-dialog";
import { BookingDetailsDialog } from "@/components/booking-details-dialog";
import { RegularsPicker } from "@/components/regulars-picker";
import { RescheduleDialog } from "@/components/reschedule-dialog";
import { DateCalendar, type CalendarDayState } from "@/components/date-calendar";
import { BookingStatusBadge, DepositStatusBadge } from "@/components/status-badge";
import { Dialog } from "@base-ui/react/dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_FIELDS } from "@/lib/custom-fields";
import { BOOKING_STATUS_LABEL, formatCents, formatDateTime, formatDuration } from "@/lib/format";
import { durationChoices, durationSummary, sessionPriceCents } from "@/lib/service-duration";
import { madridDate, madridTime, timeFromMinutes, todayInBusinessZone } from "@/lib/time";
import type { AdminTenant, BookingDto, BookingStatusName, NicheName, ServiceDto } from "@/lib/types";

type TenantSummary = {
  todayCount: number;
  monthRevenueCents: number;
  currency: string;
  occupancyPercent: number | null;
  next: {
    id: string;
    customerName: string;
    serviceName: string;
    staffName: string | null;
    startsAt: string;
    endsAt: string;
    inProgress: boolean;
  } | null;
};

type StaffChoice = { id: string; name: string; photoUrl: string | null; isActive: boolean; serviceIds: string[] };

export function AgendaPanel() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const today = todayInBusinessZone();
  const [tenant, setTenant] = useState<AdminTenant | null>(null);
  const [services, setServices] = useState<ServiceDto[]>([]);
  const [team, setTeam] = useState<StaffChoice[]>([]);
  const [teamSize, setTeamSize] = useState(1);
  const [walkStaffId, setWalkStaffId] = useState("");
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [status, setStatus] = useState("");
  const [date, setDate] = useState(today);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [walkMinutes, setWalkMinutes] = useState(0);
  const [time, setTime] = useState(deskTime);
  const [walkDate, setWalkDate] = useState(today);
  const [walkMonth, setWalkMonth] = useState(() => today.slice(0, 7));
  const [walkDayState, setWalkDayState] = useState<Record<string, CalendarDayState>>({});
  const [walkSlots, setWalkSlots] = useState<string[]>([]);
  const [walkSlotsKey, setWalkSlotsKey] = useState<string | null>(null);
  const [walkClosure, setWalkClosure] = useState<"CLOSED" | "VACATION" | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [walkOpen, setWalkOpen] = useState(false);
  const [availOpen, setAvailOpen] = useState(false);
  const [availDate, setAvailDate] = useState(today);
  const [moveBooking, setMoveBooking] = useState<BookingDto | null>(null);
  const [editBooking, setEditBooking] = useState<BookingDto | null>(null);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<BookingDto[]>([]);
  const [searching, setSearching] = useState(false);
  const [walkError, setWalkError] = useState<string | null>(null);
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
        const first = activeServices[0];
        if (first) {
          const firstChoices = durationChoices(first);
          setWalkMinutes((current) => (firstChoices.includes(current) ? current : (firstChoices[0] ?? 0)));
        }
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
    void apiFetch<{ teamSize: number; staff: StaffChoice[] }>(`/api/tenants/${slug}/staff`)
      .then((next) => {
        if (!active) return;
        setTeam(next.staff);
        setTeamSize(next.teamSize ?? 1);
      })
      .catch(() => {
        if (active) setTeam([]);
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

  useEffect(() => {
    const term = query.trim();
    if (!slug || term.length < 2) {
      setMatches([]);
      setSearching(false);
      return;
    }
    let active = true;
    setSearching(true);
    const handle = window.setTimeout(() => {
      void apiFetch<{ bookings: BookingDto[] }>(`/api/tenants/${slug}/bookings?q=${encodeURIComponent(term)}`)
        .then((payload) => {
          if (!active) return;
          setMatches(payload.bookings);
          setSearching(false);
        })
        .catch(() => {
          if (!active) return;
          setMatches([]);
          setSearching(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(handle);
    };
  }, [slug, query]);

  const onWalkMonth = useCallback((month: string) => {
    setWalkMonth((current) => (current === month ? current : month));
  }, []);

  useEffect(() => {
    if (!walkOpen || !slug || !walkMonth || !serviceId || walkMinutes < 5) return;
    const seatedNow = team.filter((person) => person.isActive).slice(0, Math.max(teamSize, 1));
    const people = seatedNow.filter((person) => person.serviceIds.includes(serviceId));
    const staffId = people.length === 1 ? people[0].id : walkStaffId;
    if (people.length > 1 && !staffId) {
      setWalkDayState({});
      return;
    }
    let active = true;
    const params = new URLSearchParams({ month: walkMonth, serviceId, duration: String(walkMinutes) });
    if (staffId) params.set("staffId", staffId);
    void apiFetch<{ days: { date: string; state: CalendarDayState }[] }>(`/api/tenants/${slug}/bookings/walk-in?${params}`)
      .then((payload) => {
        if (!active) return;
        const next: Record<string, CalendarDayState> = {};
        for (const day of payload.days) next[day.date] = day.state;
        setWalkDayState((current) => ({ ...current, ...next }));
      })
      .catch(() => {
        if (active) setWalkDayState({});
      });
    return () => {
      active = false;
    };
  }, [walkOpen, slug, walkMonth, serviceId, walkMinutes, walkStaffId, team, teamSize]);

  useEffect(() => {
    if (!walkOpen || !slug || !serviceId || !walkDate || walkMinutes < 5) return;
    const seatedNow = team.filter((person) => person.isActive).slice(0, Math.max(teamSize, 1));
    const people = seatedNow.filter((person) => person.serviceIds.includes(serviceId));
    const staffId = people.length === 1 ? people[0].id : walkStaffId;
    const key = `${serviceId}:${walkDate}:${walkMinutes}:${staffId}`;
    if (people.length > 1 && !staffId) {
      setWalkSlots([]);
      setWalkClosure(null);
      setWalkSlotsKey(key);
      return;
    }
    let active = true;
    setWalkSlotsKey(null);
    const params = new URLSearchParams({ date: walkDate, serviceId, duration: String(walkMinutes) });
    if (staffId) params.set("staffId", staffId);
    void apiFetch<{ slots: string[]; closure: "CLOSED" | "VACATION" | null }>(`/api/tenants/${slug}/bookings/walk-in?${params}`)
      .then((payload) => {
        if (!active) return;
        setWalkSlots(payload.slots);
        setWalkClosure(payload.closure);
        setTime((current) => (payload.slots.includes(current) ? current : ""));
        setWalkSlotsKey(key);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setWalkSlots([]);
        setWalkError(caught instanceof ApiClientError ? caught.message : "No se pudieron cargar los horarios");
        setWalkSlotsKey(key);
      });
    return () => {
      active = false;
    };
  }, [walkOpen, slug, serviceId, walkDate, walkMinutes, walkStaffId, team, teamSize]);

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

  async function assignStaff(bookingId: string, staffId: string) {
    if (!staffId) return;
    setBusyId(bookingId);
    setError(null);
    setNotice(null);
    try {
      const updated = await apiFetch<BookingDto>(`/api/tenants/${slug}/bookings/${bookingId}`, {
        method: "PATCH",
        body: JSON.stringify({ staffId }),
      });
      setBookings((current) => current.map((booking) => (booking.id === bookingId ? updated : booking)));
      setNotice(updated.staffName ? `Cita asignada a ${updated.staffName}.` : "Cita asignada.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo asignar la cita");
    } finally {
      setBusyId(null);
    }
  }

  async function addWalkIn(event: React.FormEvent) {
    event.preventDefault();
    if (!walkSlots.includes(time)) {
      setWalkError("Elige una hora libre");
      return;
    }
    const day = walkDate || date || today;
    setAdding(true);
    setWalkError(null);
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
          durationMinutes: walkMinutes || undefined,
          staffId: walkPeople.length === 1 ? walkPeople[0].id : walkStaffId || undefined,
          notes,
        }),
      });
      if (date !== day) {
        setDate(day);
      } else if (!status || status === created.status) {
        setBookings((current) => [...current, created].sort((left, right) => left.startsAt.localeCompare(right.startsAt)));
      }
      setName("");
      setPhone("");
      setNotes("");
      setWalkOpen(false);
      setNotice(`${created.customerName} está en la lista.`);
      setSummaryVersion((current) => current + 1);
    } catch (caught) {
      setWalkError(caught instanceof ApiClientError ? caught.message : "No se pudo añadir a la persona");
    } finally {
      setAdding(false);
    }
  }

  const selectedService = services.find((service) => service.id === serviceId) ?? null;
  const walkChoices = selectedService ? durationChoices(selectedService) : [];
  const seated = team.filter((person) => person.isActive).slice(0, Math.max(teamSize, 1));
  const walkPeople = seated.filter((person) => person.serviceIds.includes(serviceId));
  const walkStaff = walkPeople.length === 1 ? walkPeople[0].id : walkStaffId;
  const walkSlotsReady = walkSlotsKey === `${serviceId}:${walkDate}:${walkMinutes}:${walkStaff}`;
  const loading = loadedKey !== `${status}:${date}`;
  const visible = bookings
    .filter((booking) => (date ? madridDate(new Date(booking.startsAt)) === date : true))
    .sort((left, right) => left.startsAt.localeCompare(right.startsAt));
  const withAppointment = visible.filter((booking) => booking.status === "PENDING" || booking.status === "CONFIRMED");
  const dayLabel = date === today ? "hoy" : date ? formatDay(date) : "todas las fechas";

  function bookingCard(booking: BookingDto) {
    const contact = [
      booking.customerPhone,
      booking.customerEmail,
      booking.depositCents > 0 ? `seña ${formatCents(booking.depositCents, booking.currency)}` : null,
    ].filter(Boolean).join(" · ");
    return (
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
        <p className="mt-1 text-sm">
          {booking.serviceName}
          {booking.staffName ? ` · ${booking.staffName}` : ""}
          <span className="font-medium"> · {formatCents(booking.priceCents, booking.currency)}</span>
        </p>
        {contact ? <p className="mt-1 text-xs text-muted-foreground">{contact}</p> : null}
        {booking.notes ? <p className="mt-1 text-xs text-muted-foreground">{booking.notes}</p> : null}
        {tenant ? <p className="mt-2 text-xs text-muted-foreground">{describeFields(tenant.niche, booking.customFields)}</p> : null}
        {booking.status === "PENDING" || booking.status === "CONFIRMED" ? (
          seated.filter((person) => person.serviceIds.includes(booking.serviceId)).length > 1 ? (
            <label className="mt-3 flex flex-col gap-1 text-sm">
              Quién atiende
              <select
                className="h-11 rounded-lg border bg-background px-2 text-base md:h-8 md:text-sm"
                value={booking.staffId ?? ""}
                disabled={busyId === booking.id}
                onChange={(event) => void assignStaff(booking.id, event.target.value)}
              >
                {!booking.staffId ? <option value="">Sin asignar</option> : null}
                {seated
                  .filter((person) => person.serviceIds.includes(booking.serviceId))
                  .map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
              </select>
            </label>
          ) : null
        ) : null}
        <p className="sr-only">{formatDateTime(booking.startsAt)}</p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <Button type="button" size="sm" variant="outline" className="w-full sm:w-auto" disabled={busyId === booking.id} onClick={() => setEditBooking(booking)}>Corregir</Button>
          {booking.status === "PENDING" || booking.status === "CONFIRMED" ? (
            <Button type="button" size="sm" variant="outline" className="w-full sm:w-auto" disabled={busyId === booking.id} onClick={() => setMoveBooking(booking)}>Cambiar hora</Button>
          ) : null}
          <Button type="button" size="sm" variant="outline" className="w-full sm:w-auto" disabled={busyId === booking.id || booking.status === "COMPLETED" || booking.status === "CANCELLED"} onClick={() => void setBookingStatus(booking.id, "COMPLETED")}>Completar</Button>
          <Button type="button" size="sm" variant="outline" className="w-full sm:w-auto" disabled={busyId === booking.id || booking.status === "NO_SHOW" || booking.status === "CANCELLED"} onClick={() => void setBookingStatus(booking.id, "NO_SHOW")}>No asistió</Button>
          <Button type="button" size="sm" variant="destructive" className="w-full sm:w-auto" disabled={busyId === booking.id || booking.status === "CANCELLED"} onClick={() => void setBookingStatus(booking.id, "CANCELLED")}>Cancelar</Button>
        </div>
      </article>
    );
  }

  return (
    <main className="flex flex-col gap-4 px-4 py-6">
      <div>
        <p className="text-sm text-muted-foreground">Agenda</p>
        <h1 className="text-2xl font-medium tracking-tight">{tenant?.name ?? slug}</h1>
      </div>
      {summary?.next ? (
        <button
          type="button"
          className="rounded-lg bg-muted px-3 py-3 text-left"
          onClick={() => {
            setDate(madridDate(new Date(summary.next!.startsAt)));
            setQuery("");
          }}
        >
          <p className="text-xs text-muted-foreground">{summary.next.inProgress ? "Ahora" : "Siguiente cita"}</p>
          <p className="text-lg font-medium">
            {madridDate(new Date(summary.next.startsAt)) === today ? "" : `${formatDay(madridDate(new Date(summary.next.startsAt)))} · `}
            {madridTime(new Date(summary.next.startsAt))}
            {summary.next.inProgress ? `–${madridTime(new Date(summary.next.endsAt))}` : ""}
            {` · ${summary.next.customerName} · ${summary.next.serviceName}`}
            {summary.next.staffName ? ` · ${summary.next.staffName}` : ""}
          </p>
        </button>
      ) : summary ? (
        <p className="rounded-lg bg-muted px-3 py-3 text-sm text-muted-foreground">No hay más citas por delante.</p>
      ) : (
        <p className="rounded-lg bg-muted px-3 py-3 text-sm text-muted-foreground">Buscando la siguiente cita…</p>
      )}
      <section className="grid gap-2 sm:grid-cols-3">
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
      <div className="grid gap-3 sm:flex sm:items-end">
        <label className="flex flex-col gap-1 text-sm">
          Fecha
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value || today)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Estado
          <select
            className="h-11 rounded-lg border bg-background px-2 text-base md:h-8 md:text-sm"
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
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm sm:max-w-xs">
          Buscar
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nombre o teléfono" />
        </label>
        <div className="grid gap-2 sm:ml-auto sm:flex">
          <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => { setAvailDate(date || today); setAvailOpen(true); }}>
            Citas disponibles
          </Button>
          <Button type="button" className="w-full sm:w-auto" onClick={() => { setWalkDate(date || today); setWalkOpen(true); }}>
            Añadir Cita
          </Button>
        </div>
      </div>
      {query.trim().length >= 2 ? (
        <section className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">{searching ? "Buscando…" : matches.length === 0 ? "No hay citas con ese nombre o teléfono." : `${matches.length === 1 ? "1 cita" : `${matches.length} citas`}`}</p>
          {matches.map((booking) => (
            <article key={booking.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
              <span>
                {booking.customerName} · {formatDay(madridDate(new Date(booking.startsAt)))} · {madridTime(new Date(booking.startsAt))} · {booking.serviceName}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setDate(madridDate(new Date(booking.startsAt)));
                  setQuery("");
                }}
              >
                Ver en la agenda
              </Button>
            </article>
          ))}
        </section>
      ) : null}
      <BookingDetailsDialog
        slug={slug}
        booking={editBooking}
        open={editBooking !== null}
        onOpenChange={(next) => {
          if (!next) setEditBooking(null);
        }}
        onSaved={(updated) => {
          setBookings((current) => current.map((item) => (item.id === updated.id ? updated : item)));
          setMatches((current) => current.map((item) => (item.id === updated.id ? updated : item)));
          setNotice(`Datos de ${updated.customerName} actualizados.`);
          setEditBooking(null);
        }}
      />
      <RescheduleDialog
        slug={slug}
        booking={moveBooking}
        open={moveBooking !== null}
        onOpenChange={(next) => {
          if (!next) setMoveBooking(null);
        }}
        onMoved={(updated) => {
          setBookings((current) => current.map((item) => (item.id === updated.id ? updated : item)));
          setSummaryVersion((current) => current + 1);
          setNotice(`${updated.customerName} pasa al ${formatDay(madridDate(new Date(updated.startsAt)))} a las ${madridTime(new Date(updated.startsAt))}.`);
          setMoveBooking(null);
        }}
      />
      <AvailableSlotsDialog
        slug={slug}
        open={availOpen}
        onOpenChange={setAvailOpen}
        day={availDate}
        onDayChange={setAvailDate}
        services={services}
        team={team}
        teamSize={teamSize}
        onCreated={(created) => {
          const day = madridDate(new Date(created.startsAt));
          if (date !== day) {
            setDate(day);
          } else if (!status || status === created.status) {
            setBookings((current) => [...current, created].sort((left, right) => left.startsAt.localeCompare(right.startsAt)));
          }
          setNotice(`${created.customerName} está en la lista.`);
          setSummaryVersion((current) => current + 1);
        }}
      />
      <Dialog.Root open={walkOpen} onOpenChange={setWalkOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
          <Dialog.Popup className="fixed bottom-0 left-0 z-50 max-h-[92dvh] w-full overflow-y-auto rounded-t-xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-card-foreground shadow-lg ring-1 ring-foreground/10 sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(32rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
            <Dialog.Title className="text-base font-medium">Añadir Cita</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted-foreground">
              Para quien llega sin reserva. Queda confirmada, sin anticipo. Solo días y horas dentro del horario, sin pisar otra cita.
            </Dialog.Description>
            <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(event) => void addWalkIn(event)}>
              <RegularsPicker slug={slug} name={name} phone={phone} onPick={(person) => { setName(person.name); setPhone(person.phone); }} />
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                Nombre
                <Input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required minLength={2} />
              </label>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                Teléfono
                <Input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="tel" />
              </label>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                Servicio
                <select
                  className="h-11 rounded-lg border bg-background px-2 text-base md:h-8 md:text-sm"
                  value={serviceId}
                  onChange={(event) => {
                    const nextId = event.target.value;
                    setServiceId(nextId);
                    const next = services.find((service) => service.id === nextId);
                    const nextChoices = next ? durationChoices(next) : [];
                    setWalkMinutes((current) => (nextChoices.includes(current) ? current : (nextChoices[0] ?? 0)));
                  }}
                  required
                >
                  {services.length === 0 ? <option value="">Sin servicios activos</option> : null}
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name} · {durationSummary(service)}
                    </option>
                  ))}
                </select>
              </label>
              {walkPeople.length > 1 ? (
                <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                  Quién atiende
                  <select
                    className="h-11 rounded-lg border bg-background px-2 text-base md:h-8 md:text-sm"
                    value={walkPeople.some((person) => person.id === walkStaffId) ? walkStaffId : ""}
                    onChange={(event) => setWalkStaffId(event.target.value)}
                    required
                  >
                    <option value="">Elige a alguien</option>
                    {walkPeople.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {walkChoices.length > 1 ? (
                <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                  Duración
                  <select
                    className="h-11 rounded-lg border bg-background px-2 text-base md:h-8 md:text-sm"
                    value={walkChoices.includes(walkMinutes) ? walkMinutes : walkChoices[0]}
                    onChange={(event) => setWalkMinutes(Number(event.target.value))}
                  >
                    {walkChoices.map((minutes) => {
                      if (!selectedService) return null;
                      return (
                        <option key={minutes} value={minutes}>
                          {formatDuration(minutes)} · {formatCents(sessionPriceCents(selectedService, minutes), selectedService.currency)}
                        </option>
                      );
                    })}
                  </select>
                </label>
              ) : null}
              {walkPeople.length > 1 && !walkStaffId ? (
                <p className="text-sm text-muted-foreground sm:col-span-2">Elige quién atiende para ver los días y las horas libres.</p>
              ) : (
                <>
                  <div className="sm:col-span-2">
                    <p className="mb-1 text-sm">Fecha</p>
                    <DateCalendar value={walkDate} onChange={setWalkDate} dayState={walkDayState} onMonthChange={onWalkMonth} />
                    <p className="mt-2 text-xs text-muted-foreground">En verde hay huecos libres. En rojo el día está completo. En gris, el local está cerrado.</p>
                  </div>
                  <div className="flex flex-col gap-2 sm:col-span-2">
                    <p className="text-sm">Hora</p>
                    {walkSlotsReady ? null : <p className="text-sm text-muted-foreground">Cargando horas…</p>}
                    {walkSlotsReady && walkSlots.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {walkClosure === "VACATION"
                          ? "Este día está de vacaciones."
                          : walkClosure === "CLOSED"
                            ? "Este día está cerrado."
                            : "No hay huecos libres ese día."}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      {walkSlots.map((slot) => (
                        <Button key={slot} type="button" size="sm" variant={slot === time ? "default" : "outline"} className="min-h-11 min-w-16" onClick={() => setTime(slot)}>
                          {slot}
                        </Button>
                      ))}
                    </div>
                  </div>
                </>
              )}
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                Nota
                <Input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Opcional" />
              </label>
              {walkError ? <p role="alert" className="text-sm text-destructive sm:col-span-2">{walkError}</p> : null}
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button type="submit" disabled={adding || services.length === 0 || !time}>
                  {adding ? "Añadiendo…" : "Añadir a la lista"}
                </Button>
                <Dialog.Close className={buttonVariants({ variant: "outline" })}>Cerrar</Dialog.Close>
              </div>
            </form>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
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
          {seated.length > 0 ? (
            <div className={`grid gap-4 ${teamSize > 2 ? "lg:grid-cols-3" : teamSize > 1 ? "lg:grid-cols-2" : "grid-cols-1"}`}>
              {[
                ...seated,
                ...team.filter((person) => !person.isActive && visible.some((booking) => booking.staffId === person.id)),
              ].map((person) => (
                <section key={person.id} className="flex flex-col gap-3">
                  <h3 className="flex items-center gap-2 text-sm font-medium">
                    {person.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={person.photoUrl} alt="" referrerPolicy="no-referrer" className="size-8 rounded-full object-cover" />
                    ) : null}
                    {person.name}{person.isActive ? "" : " · oculta"}
                  </h3>
                  {visible.filter((booking) => booking.staffId === person.id).length === 0 ? (
                    <p className="text-sm text-muted-foreground">Sin citas.</p>
                  ) : null}
                  {visible.filter((booking) => booking.staffId === person.id).map((booking) => bookingCard(booking))}
                </section>
              ))}
              {visible.some((booking) => !booking.staffId) ? (
                <section className="flex flex-col gap-3">
                  <h3 className="text-sm font-medium">Sin asignar</h3>
                  {visible.filter((booking) => !booking.staffId).map((booking) => bookingCard(booking))}
                </section>
              ) : null}
            </div>
          ) : (
            visible.map((booking) => bookingCard(booking))
          )}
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
