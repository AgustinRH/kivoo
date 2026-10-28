"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_LABEL } from "@/lib/format";
import type { PublicTenant } from "@/lib/types";

export function HomeScreen() {
  const [tenants, setTenants] = useState<PublicTenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ tenants: PublicTenant[] }>("/api/tenants");
      setTenants(data.tenants);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudieron cargar los espacios");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    void apiFetch<{ tenants: PublicTenant[] }>("/api/tenants")
      .then((data) => {
        if (active) setTenants(data.tenants);
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof ApiClientError ? caught.message : "No se pudieron cargar los espacios");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Espacios</h2>
          <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>
            Actualizar
          </Button>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {loading ? <p className="text-sm text-muted-foreground">Cargando espacios…</p> : null}
        {!loading && tenants.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay espacios. Crea el primero.</p>
        ) : null}
        <div className="flex flex-col gap-3">
          {tenants.map((tenant) => (
            <Card key={tenant.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="size-3 rounded-full" style={{ backgroundColor: tenant.primaryColor }} />
                  {tenant.name}
                </CardTitle>
                <CardDescription>
                  /{tenant.slug}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{NICHE_LABEL[tenant.niche]}</Badge>
                <Button nativeButton={false} render={<Link href={`/${tenant.slug}`} />} variant="outline">
                  Reservar
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Nuevo espacio</CardTitle>
          <CardDescription>La cuenta del negocio abre su panel y deja fuera los datos de los demás.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button nativeButton={false} render={<Link href="/register" />}>
            Registrar negocio
          </Button>
          <Button nativeButton={false} render={<Link href="/login" />} variant="outline">
            Ya tengo cuenta
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
