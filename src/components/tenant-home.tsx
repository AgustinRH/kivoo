"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_LABEL, formatCents, formatDuration, foregroundFor } from "@/lib/format";
import type { PublicTenant, ServiceDto } from "@/lib/types";

export function TenantHome() {
  const params = useParams<{ tenantSlug: string }>();
  const slug = params.tenantSlug ?? "";
  const [tenant, setTenant] = useState<PublicTenant | null>(null);
  const [services, setServices] = useState<ServiceDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);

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

  return (
    <main>
      <section className="px-4 py-10" style={{ backgroundColor: tenant.primaryColor, color: foregroundFor(tenant.primaryColor) }}>
        <div className="mx-auto w-full max-w-5xl">
          <p className="text-sm opacity-80">{NICHE_LABEL[tenant.niche]}</p>
          <h1 className="mt-1 text-3xl font-medium tracking-tight">{tenant.name}</h1>
          <p className="mt-2 max-w-xl text-sm opacity-80">Elige un servicio y reserva un hueco libre. El anticipo se confirma cuando Stripe avisa al servidor.</p>
        </div>
      </section>
      <section className="mx-auto grid w-full max-w-5xl gap-4 px-4 py-8 sm:grid-cols-2">
        {services.length === 0 ? <p className="text-sm text-muted-foreground">Este espacio todavía no tiene servicios.</p> : null}
        {services.map((service) => (
          <Card key={service.id}>
            <CardHeader>
              <CardTitle>{service.name}</CardTitle>
              <CardDescription>
                {formatDuration(service.durationMinutes)} · {formatCents(service.priceCents, service.currency)}
                {service.depositCents > 0 ? ` · anticipo ${formatCents(service.depositCents, service.currency)}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {service.description ? <p className="text-sm text-muted-foreground">{service.description}</p> : null}
              <Button nativeButton={false} render={<Link href={`/${slug}/book/${service.id}`} />}>
                Reservar
              </Button>
            </CardContent>
          </Card>
        ))}
      </section>
    </main>
  );
}
