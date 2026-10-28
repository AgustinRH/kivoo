"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_LABEL, formatCents, formatDuration, foregroundFor } from "@/lib/format";
import { WEEKDAYS } from "@/lib/time";
import type { PublicTenant, ServiceDto } from "@/lib/types";

type HourRow = { dayOfWeek: number; startTime: string; endTime: string };

export function TenantHome() {
  const params = useParams<{ tenantSlug: string }>();
  const slug = params.tenantSlug ?? "";
  const [tenant, setTenant] = useState<PublicTenant | null>(null);
  const [services, setServices] = useState<ServiceDto[]>([]);
  const [hours, setHours] = useState<HourRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void Promise.all([
      apiFetch<PublicTenant>(`/api/tenants/${slug}`),
      apiFetch<{ services: ServiceDto[] }>(`/api/tenants/${slug}/services`),
      apiFetch<{ days: HourRow[] }>(`/api/tenants/${slug}/hours`),
    ])
      .then(([nextTenant, nextServices, nextHours]) => {
        if (!active) return;
        setTenant(nextTenant);
        setServices(nextServices.services);
        setHours(nextHours.days);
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

  if (slug && loadedSlug !== slug) {
    return <p className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">Cargando el espacio…</p>;
  }
  if (!tenant) {
    return (
      <p role="alert" className="mx-auto max-w-5xl px-4 py-10 text-sm text-destructive">
        {error ?? "No existe ese espacio"}
      </p>
    );
  }

  const ink = foregroundFor(tenant.primaryColor);
  const accentInk = foregroundFor(tenant.accentColor);
  const week = WEEKDAYS.map((day) => ({
    ...day,
    ranges: hours
      .filter((row) => row.dayOfWeek === day.dayOfWeek)
      .sort((left, right) => left.startTime.localeCompare(right.startTime)),
  }));

  return (
    <main style={{ backgroundColor: tenant.secondaryColor }}>
      <section className="px-4 py-12" style={{ backgroundColor: tenant.primaryColor, color: ink }}>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-4">
            {tenant.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={tenant.logoUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="size-20 rounded-2xl bg-white object-contain p-1 shadow-sm"
              />
            ) : (
              <span className="flex size-20 items-center justify-center rounded-2xl bg-white/15 text-2xl">
                {tenant.name.slice(0, 1)}
              </span>
            )}
            <div>
              <p className="text-xs tracking-wide uppercase opacity-75">{NICHE_LABEL[tenant.niche]}</p>
              <h1 className="mt-1 text-4xl font-medium tracking-tight">{tenant.name}</h1>
            </div>
          </div>
          <p className="max-w-sm text-sm leading-6 opacity-85">
            Elige el servicio, el día y la hora. Si hay seña, se paga ahora y el resto se abona en el local.
          </p>
        </div>
      </section>
      <section className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-10 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <h2 className="text-sm font-medium tracking-wide uppercase" style={{ color: tenant.accentColor }}>
            Servicios
          </h2>
          {services.length === 0 ? <p className="text-sm text-muted-foreground">Este espacio todavía no tiene servicios.</p> : null}
          <div className="grid gap-4">
            {services.map((service) => {
              const depositDue = tenant.depositsEnabled && service.depositCents > 0;
              return (
                <article key={service.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-sm" style={{ borderTopColor: tenant.accentColor, borderTopWidth: 3 }}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="text-lg font-medium">{service.name}</h3>
                    <p className="text-lg font-medium" style={{ color: tenant.accentColor }}>
                      {formatCents(service.priceCents, service.currency)}
                    </p>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {formatDuration(service.durationMinutes)}
                    {depositDue ? ` · seña ${formatCents(service.depositCents, service.currency)}` : " · sin anticipo"}
                  </p>
                  {service.description ? <p className="text-sm leading-6">{service.description}</p> : null}
                  <Button
                    nativeButton={false}
                    className="w-fit"
                    style={{ backgroundColor: tenant.accentColor, color: accentInk }}
                    render={<Link href={`/${slug}/book/${service.id}`} />}
                  >
                    Reservar
                  </Button>
                </article>
              );
            })}
          </div>
        </div>
        <aside className="h-fit rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-sm font-medium tracking-wide uppercase" style={{ color: tenant.accentColor }}>
            Horario
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">Hora de Madrid. Festivos y vacaciones se cierran al reservar.</p>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            {week.map((day) => (
              <li key={day.dayOfWeek} className="flex items-start justify-between gap-3">
                <span>{day.label}</span>
                <span className="text-right text-muted-foreground">
                  {day.ranges.length === 0 ? "Cerrado" : day.ranges.map((range) => `${range.startTime}–${range.endTime}`).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </section>
    </main>
  );
}
