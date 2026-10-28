"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { NicheFields } from "@/components/niche-fields";
import { DepositStatusBadge, BookingStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/field";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { buildCustomFields, emptyFieldValues } from "@/lib/custom-fields";
import { NICHE_LABEL, formatCents, formatDateTime, formatDuration, foregroundFor } from "@/lib/format";
import type { BookingReceipt, PublicTenant, ServiceDto } from "@/lib/types";

type BookingResponse = {
  booking: BookingReceipt;
  clientSecret: string | null;
  paymentError: string | null;
};

function depositMessage(result: BookingResponse): string {
  switch (result.booking.depositStatus) {
    case "PAID":
      return "Stripe confirmó el anticipo.";
    case "REFUNDED":
      return "Stripe registró la devolución del anticipo.";
    case "FAILED":
      return "Stripe notificó que el cobro falló.";
    case "NOT_REQUIRED":
      return "No hay cobro pendiente.";
    default:
      return result.paymentError ?? "El anticipo sigue pendiente hasta que Stripe lo confirme.";
  }
}

export function BookingPanel() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [tenant, setTenant] = useState<PublicTenant | null>(null);
  const [services, setServices] = useState<ServiceDto[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [fields, setFields] = useState<Record<string, string | boolean>>({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [notes, setNotes] = useState("");
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BookingResponse | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void Promise.all([
      apiFetch<PublicTenant>(`/api/tenants/${slug}`),
      apiFetch<{ services: ServiceDto[] }>(`/api/tenants/${slug}/services`),
    ])
      .then(([nextTenant, nextServices]) => {
        if (!active) return;
        setTenant(nextTenant);
        setServices(nextServices.services);
        setServiceId(nextServices.services[0]?.id ?? "");
        setFields(emptyFieldValues(nextTenant.niche));
        setError(null);
        setLoadedSlug(slug);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setTenant(null);
        setError(caught instanceof ApiClientError ? caught.message : "No se pudo cargar el espacio");
        setLoadedSlug(slug);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const selected = services.find((service) => service.id === serviceId) ?? null;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenant || !selected) return;
    setPending(true);
    setError(null);
    try {
      const created = await apiFetch<BookingResponse>(`/api/tenants/${tenant.slug}/bookings`, {
        method: "POST",
        body: JSON.stringify({
          serviceId: selected.id,
          customerName: name,
          customerEmail: email,
          customerPhone: phone,
          startsAt: new Date(startsAt).toISOString(),
          notes,
          customFields: buildCustomFields(tenant.niche, fields),
        }),
      });
      setResult(created);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo crear la reserva");
    } finally {
      setPending(false);
    }
  }

  async function refreshReceipt() {
    if (!tenant || !result) return;
    try {
      const booking = await apiFetch<BookingReceipt>(`/api/tenants/${tenant.slug}/bookings/${result.booking.id}`);
      setResult({ ...result, booking });
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo actualizar el estado");
    }
  }

  const loading = Boolean(slug) && loadedSlug !== slug;

  if (loading) {
    return <p className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">Cargando el espacio…</p>;
  }
  if (!tenant) {
    return (
      <p role="alert" className="mx-auto max-w-5xl px-4 py-10 text-sm text-destructive">
        {error ?? "No existe ese espacio"}
      </p>
    );
  }

  const headerText = foregroundFor(tenant.primaryColor);

  return (
    <main>
      <section className="px-4 py-10" style={{ backgroundColor: tenant.primaryColor, color: headerText }}>
        <div className="mx-auto flex w-full max-w-5xl items-center gap-4">
          {tenant.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tenant.logoUrl} alt="" referrerPolicy="no-referrer" className="size-12 rounded-lg bg-white object-contain" />
          ) : (
            <span className="flex size-12 items-center justify-center rounded-lg bg-white/15 text-lg">
              {tenant.name.slice(0, 1)}
            </span>
          )}
          <div>
            <p className="text-sm opacity-80">{NICHE_LABEL[tenant.niche]}</p>
            <h1 className="text-3xl font-medium tracking-tight">{tenant.name}</h1>
          </div>
        </div>
      </section>
      <div className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium">Servicios</h2>
          {services.length === 0 ? <p className="text-sm text-muted-foreground">No hay servicios activos.</p> : null}
          {services.map((service) => {
            const active = service.id === serviceId;
            return (
              <button
                key={service.id}
                type="button"
                aria-pressed={active}
                onClick={() => setServiceId(service.id)}
                className="rounded-xl bg-card px-3 py-3 text-left ring-1 ring-foreground/10"
                style={active ? { outline: `2px solid ${tenant.accentColor}` } : undefined}
              >
                <span className="block text-sm font-medium">{service.name}</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {formatDuration(service.durationMinutes)} · {formatCents(service.priceCents, service.currency)}
                </span>
                <span className="mt-1 block text-xs" style={{ color: tenant.accentColor }}>
                  {service.depositCents > 0 && tenant.depositsEnabled
                    ? `Anticipo ${formatCents(service.depositCents, service.currency)}`
                    : "Sin anticipo"}
                </span>
              </button>
            );
          })}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Nueva reserva</CardTitle>
            <CardDescription>
              {selected && selected.depositCents > 0 && tenant.depositsEnabled
                ? `El anticipo de ${formatCents(selected.depositCents, selected.currency)} solo se marca cobrado cuando Stripe avisa al servidor.`
                : "Este servicio no pide anticipo. La reserva queda confirmada al crearla."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre" htmlFor="customer-name">
                  <Input id="customer-name" required value={name} onChange={(event) => setName(event.target.value)} />
                </Field>
                <Field label="Email" htmlFor="customer-email">
                  <Input id="customer-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
                </Field>
                <Field label="Teléfono" htmlFor="customer-phone">
                  <Input id="customer-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
                </Field>
                <Field label="Fecha y hora" htmlFor="starts-at">
                  <Input id="starts-at" type="datetime-local" required value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />
                </Field>
              </div>
              <NicheFields
                niche={tenant.niche}
                values={fields}
                onChange={(field, value) => setFields((current) => ({ ...current, [field]: value }))}
              />
              <Field label="Notas" htmlFor="notes">
                <Textarea id="notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
              </Field>
              {error ? (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              ) : null}
              <Button type="submit" disabled={pending || !selected}>
                {pending ? "Reservando…" : "Confirmar reserva"}
              </Button>
            </form>
            {result ? (
              <div className="mt-6 rounded-lg bg-muted px-3 py-3 text-sm">
                <p className="font-medium">Reserva de {result.booking.customerName}</p>
                <p className="mt-1 text-muted-foreground">
                  {result.booking.serviceName} · {formatDateTime(result.booking.startsAt)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <BookingStatusBadge status={result.booking.status} />
                  <DepositStatusBadge status={result.booking.depositStatus} />
                </div>
                <p className="mt-3 text-muted-foreground">{depositMessage(result)}</p>
                {result.clientSecret ? (
                  <p className="mt-2 break-all font-mono text-xs text-muted-foreground">Cobro iniciado en Stripe.</p>
                ) : null}
                <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void refreshReceipt()}>
                  Actualizar estado
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
