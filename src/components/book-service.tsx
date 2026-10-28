"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { DateCalendar, type CalendarDayState } from "@/components/date-calendar";
import { NicheFields } from "@/components/niche-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/field";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { buildCustomFields, emptyFieldValues } from "@/lib/custom-fields";
import { NICHE_LABEL, formatCents, formatDuration, foregroundFor } from "@/lib/format";
import { madridDate } from "@/lib/time";
import type { PublicTenant, ServiceDto } from "@/lib/types";

type CheckoutResponse = {
  booking: { id: string };
  url: string | null;
  paymentError: string | null;
};

export function BookService() {
  const params = useParams<{ tenantSlug: string; serviceId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = params.tenantSlug ?? "";
  const serviceId = params.serviceId ?? "";
  const [tenant, setTenant] = useState<PublicTenant | null>(null);
  const [service, setService] = useState<ServiceDto | null>(null);
  const [fields, setFields] = useState<Record<string, string | boolean>>({});
  const [date, setDate] = useState(() => madridDate(new Date()));
  const [visibleMonth, setVisibleMonth] = useState(() => madridDate(new Date()).slice(0, 7));
  const [dayState, setDayState] = useState<Record<string, CalendarDayState>>({});
  const [slots, setSlots] = useState<string[]>([]);
  const [closure, setClosure] = useState<"CLOSED" | "VACATION" | null>(null);
  const [windowDays, setWindowDays] = useState<number | null>(null);
  const [slotsLoadedFor, setSlotsLoadedFor] = useState<string | null>(null);
  const [timeSlot, setTimeSlot] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const cancelled = searchParams.get("cancelled") === "1";

  useEffect(() => {
    if (!slug || !serviceId) return;
    let active = true;
    void Promise.all([
      apiFetch<PublicTenant>(`/api/tenants/${slug}`),
      apiFetch<{ services: ServiceDto[] }>(`/api/tenants/${slug}/services`),
    ])
      .then(([nextTenant, nextServices]) => {
        if (!active) return;
        const selected = nextServices.services.find((item) => item.id === serviceId) ?? null;
        setTenant(nextTenant);
        setService(selected);
        setFields(emptyFieldValues(nextTenant.niche));
        setError(selected ? null : "Ese servicio no está disponible");
        setLoadedKey(`${slug}:${serviceId}`);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setTenant(null);
        setError(caught instanceof ApiClientError ? caught.message : "No se pudo cargar el servicio");
        setLoadedKey(`${slug}:${serviceId}`);
      });
    return () => {
      active = false;
    };
  }, [slug, serviceId]);

  const onMonthChange = useCallback((month: string) => {
    setVisibleMonth((current) => (current === month ? current : month));
  }, []);

  useEffect(() => {
    if (!slug || !visibleMonth) return;
    let active = true;
    void apiFetch<{ days: { date: string; state: CalendarDayState }[] }>(
      `/api/tenants/${slug}/calendar?month=${visibleMonth}`,
    )
      .then((payload) => {
        if (!active) return;
        const next: Record<string, CalendarDayState> = {};
        for (const day of payload.days) next[day.date] = day.state;
        setDayState((current) => ({ ...current, ...next }));
      })
      .catch(() => {
        if (!active) return;
      });
    return () => {
      active = false;
    };
  }, [slug, visibleMonth]);

  useEffect(() => {
    if (!slug || !serviceId || !date) return;
    let active = true;
    setSlotsLoadedFor(null);
    setClosure(null);
    setWindowDays(null);
    void apiFetch<{ slots: string[]; closure: "CLOSED" | "VACATION" | null; unavailable: "CLOSED" | "VACATION" | "WINDOW" | null; bookingWindowDays: number | null }>(`/api/tenants/${slug}/slots?serviceId=${serviceId}&date=${date}`)
      .then((payload) => {
        if (!active) return;
        setSlots(payload.slots);
        setClosure(payload.closure);
        setWindowDays(payload.unavailable === "WINDOW" ? payload.bookingWindowDays : null);
        setTimeSlot((current) => (payload.slots.includes(current) ? current : ""));
        setSlotsLoadedFor(`${serviceId}:${date}`);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setSlots([]);
        setError(caught instanceof ApiClientError ? caught.message : "No se pudieron cargar los horarios");
        setSlotsLoadedFor(`${serviceId}:${date}`);
      });
    return () => {
      active = false;
    };
  }, [slug, serviceId, date]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenant || !service || !timeSlot) return;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const result = await apiFetch<CheckoutResponse>("/api/checkout", {
        method: "POST",
        body: JSON.stringify({
          tenantId: tenant.id,
          serviceId: service.id,
          clientName: name,
          clientEmail: email,
          clientPhone: phone,
          date,
          timeSlot,
          customFields: buildCustomFields(tenant.niche, fields),
        }),
      });
      if (result.url) {
        window.location.assign(result.url);
        return;
      }
      if (result.paymentError) {
        setNotice(result.paymentError);
      }
      router.push(`/success?slug=${tenant.slug}&booking=${result.booking.id}`);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo crear la reserva");
    } finally {
      setPending(false);
    }
  }

  if (slug && loadedKey !== `${slug}:${serviceId}`) {
    return <p className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">Cargando la reserva…</p>;
  }
  if (!tenant || !service) {
    return (
      <p role="alert" className="mx-auto max-w-5xl px-4 py-10 text-sm text-destructive">
        {error ?? "No existe ese servicio"}
      </p>
    );
  }

  const slotsReady = slotsLoadedFor === `${serviceId}:${date}`;
  const depositDue = tenant.depositsEnabled && service.depositCents > 0;
  const remainderCents = Math.max(0, service.priceCents - (depositDue ? service.depositCents : 0));
  const ink = foregroundFor(tenant.primaryColor);
  const accentInk = foregroundFor(tenant.accentColor);
  const chosen = timeSlot ? `${formatVisit(date)} · ${timeSlot}` : "Elige un día y una hora";

  return (
    <main style={{ backgroundColor: tenant.secondaryColor }}>
      <section className="px-4 py-10" style={{ backgroundColor: tenant.primaryColor, color: ink }}>
        <div className="mx-auto flex w-full max-w-5xl items-center gap-4">
          {tenant.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tenant.logoUrl} alt="" referrerPolicy="no-referrer" className="size-16 rounded-2xl bg-white object-contain p-1" />
          ) : null}
          <div>
            <Link href={`/${slug}`} className="text-sm opacity-80">
              {tenant.name} · {NICHE_LABEL[tenant.niche]}
            </Link>
            <h1 className="mt-1 text-3xl font-medium tracking-tight">{service.name}</h1>
            <p className="mt-2 text-sm opacity-85">
              {formatDuration(service.durationMinutes)} · {formatCents(service.priceCents, service.currency)}
              {depositDue ? ` · seña ${formatCents(service.depositCents, service.currency)}` : " · sin anticipo"}
            </p>
          </div>
        </div>
      </section>
      <form onSubmit={onSubmit} className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-8 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Fecha y hora</CardTitle>
            <CardDescription>Los huecos siguen el horario del negocio, en hora de Madrid.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {cancelled ? (
              <p role="status" className="text-sm text-muted-foreground">
                El pago se canceló. Puedes elegir otro hueco.
              </p>
            ) : null}
            <DateCalendar value={date} onChange={setDate} dayState={dayState} onMonthChange={onMonthChange} />
            <p className="text-xs text-muted-foreground">
              Los días en gris están cerrados, de vacaciones o fuera de los días que admite la agenda.
            </p>
            {!slotsReady ? <p className="text-sm text-muted-foreground">Cargando huecos…</p> : null}
            {slotsReady && slots.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {closure === "VACATION"
                  ? "Este día está de vacaciones."
                  : closure === "CLOSED"
                    ? "Este día está cerrado."
                    : windowDays
                      ? `La agenda admite citas dentro de los próximos ${windowDays} días.`
                      : "No hay huecos libres ese día."}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {slots.map((slot) => (
                <Button
                  key={slot}
                  type="button"
                  size="sm"
                  variant={slot === timeSlot ? "default" : "outline"}
                  style={slot === timeSlot ? { backgroundColor: tenant.accentColor, color: accentInk } : undefined}
                  onClick={() => setTimeSlot(slot)}
                >
                  {slot}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="h-fit shadow-sm">
          <CardHeader>
            <CardTitle>Tu cita</CardTitle>
            <CardDescription>{chosen}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="rounded-xl px-3 py-3 text-sm" style={{ backgroundColor: tenant.secondaryColor }}>
              <p className="font-medium">{service.name}</p>
              <p className="mt-1 text-muted-foreground">{formatDuration(service.durationMinutes)} · {formatCents(service.priceCents, service.currency)}</p>
            </div>
            <Field label="Nombre" htmlFor="client-name">
              <Input id="client-name" required value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="Email" htmlFor="client-email">
              <Input id="client-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
            </Field>
            <Field label="Teléfono" htmlFor="client-phone">
              <Input id="client-phone" type="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} />
            </Field>
            <NicheFields
              niche={tenant.niche}
              values={fields}
              onChange={(name, value) => setFields((current) => ({ ...current, [name]: value }))}
            />
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            {notice ? (
              <p role="status" className="text-sm text-muted-foreground">
                {notice}
              </p>
            ) : null}
            {depositDue ? (
              <div className="rounded-xl px-3 py-3 text-sm" style={{ backgroundColor: tenant.secondaryColor }}>
                <p>Seña a pagar ahora: {formatCents(service.depositCents, service.currency)}</p>
                <p className="mt-1">Resto en el local: {formatCents(remainderCents, service.currency)}</p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Sin pago por adelantado.</p>
            )}
            <Button type="submit" disabled={pending || !timeSlot} style={{ backgroundColor: tenant.accentColor, color: accentInk }}>
              {pending ? "Reservando…" : depositDue ? "Pagar depósito y confirmar" : "Confirmar reserva gratis"}
            </Button>
          </CardContent>
        </Card>
      </form>
    </main>
  );
}

function formatVisit(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Madrid",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}
