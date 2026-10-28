"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_LABEL } from "@/lib/format";
import type { AdminTenant } from "@/lib/types";

export function SettingsPanel() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const [tenant, setTenant] = useState<AdminTenant | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void apiFetch<AdminTenant>(`/api/tenants/${slug}`)
      .then((next) => {
        if (!active) return;
        setTenant(next);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(caught instanceof ApiClientError ? caught.message : "No se pudo cargar la configuración");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <main className="flex flex-col gap-4 px-4 py-6">
      <Card>
        <CardHeader>
          <CardTitle>Configuración</CardTitle>
          <CardDescription>Marca, nicho y límites del plan de este espacio.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          {error ? <p role="alert" className="text-destructive">{error}</p> : null}
          {!tenant && !error ? <p className="text-muted-foreground">Cargando…</p> : null}
          {tenant ? (
            <>
              <p>Nombre: {tenant.name}</p>
              <p>Dirección pública: /{tenant.slug}</p>
              <p>Nicho: {NICHE_LABEL[tenant.niche]}</p>
              <p>Plan: Pro · {tenant.subscriptionStatus}</p>
              <p>
                Prueba hasta: {tenant.trialEndsAt ? new Date(tenant.trialEndsAt).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" }) : "sin fecha"}
              </p>
              <p>Servicios: {tenant.serviceCount} / {tenant.maxServices}</p>
              <p>Reservas del mes: {tenant.monthlyBookingCount} / {tenant.maxBookingsPerMonth}</p>
              <p>Anticipos: {tenant.depositsEnabled ? "activados" : "desactivados"}</p>
              <div className="flex gap-3">
                <ColorSwatch label="Primario" color={tenant.primaryColor} />
                <ColorSwatch label="Secundario" color={tenant.secondaryColor} />
                <ColorSwatch label="Acento" color={tenant.accentColor} />
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}

function ColorSwatch({ label, color }: { label: string; color: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="size-4 rounded-full border" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}
