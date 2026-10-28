"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/field";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { eurosToCents, formatCents, formatDuration } from "@/lib/format";
import type { ServiceDto } from "@/lib/types";

const emptyForm = { name: "", description: "", duration: "45", price: "40", deposit: "10", isActive: true };

export function ServicesPanel() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const [services, setServices] = useState<ServiceDto[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void apiFetch<{ services: ServiceDto[] }>(`/api/tenants/${slug}/services`)
      .then((payload) => {
        if (!active) return;
        setServices(payload.services);
        setError(null);
        setLoaded(true);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(caught instanceof ApiClientError ? caught.message : "No se pudieron cargar los servicios");
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  function edit(service: ServiceDto) {
    setEditingId(service.id);
    setForm({
      name: service.name,
      description: service.description ?? "",
      duration: String(service.durationMinutes),
      price: (service.priceCents / 100).toString(),
      deposit: (service.depositCents / 100).toString(),
      isActive: service.isActive,
    });
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);
    const body = {
      name: form.name,
      description: form.description,
      durationMinutes: Number(form.duration),
      priceCents: eurosToCents(form.price),
      depositCents: eurosToCents(form.deposit),
      currency: "eur",
      isActive: form.isActive,
    };
    try {
      if (editingId) {
        const updated = await apiFetch<ServiceDto>(`/api/tenants/${slug}/services/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        setServices((current) => current.map((service) => (service.id === updated.id ? updated : service)));
        setNotice("Servicio actualizado.");
      } else {
        const created = await apiFetch<ServiceDto>(`/api/tenants/${slug}/services`, {
          method: "POST",
          body: JSON.stringify(body),
        });
        setServices((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name, "es")));
        setNotice("Servicio creado.");
      }
      setEditingId(null);
      setForm(emptyForm);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo guardar el servicio");
    } finally {
      setPending(false);
    }
  }

  async function remove(service: ServiceDto) {
    setError(null);
    setNotice(null);
    try {
      await apiFetch<{ deleted: boolean }>(`/api/tenants/${slug}/services/${service.id}`, {
        method: "DELETE",
      });
      setServices((current) => current.filter((item) => item.id !== service.id));
      setNotice("Servicio eliminado.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo eliminar el servicio");
    }
  }

  async function hide(service: ServiceDto) {
    setError(null);
    try {
      const updated = await apiFetch<ServiceDto>(`/api/tenants/${slug}/services/${service.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: service.name,
          description: service.description ?? "",
          durationMinutes: service.durationMinutes,
          priceCents: service.priceCents,
          depositCents: service.depositCents,
          currency: service.currency,
          isActive: false,
        }),
      });
      setServices((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setNotice("Servicio oculto en la página pública.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo ocultar el servicio");
    }
  }

  return (
    <main className="grid gap-6 px-4 py-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{editingId ? "Editar servicio" : "Nuevo servicio"}</CardTitle>
          <CardDescription>Título, duración, precio total y depósito, en euros.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-3">
            <Field label="Título" htmlFor="service-name">
              <Input id="service-name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </Field>
            <Field label="Descripción" htmlFor="service-description">
              <Textarea id="service-description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Minutos" htmlFor="service-duration">
                <Input id="service-duration" type="number" min={5} required value={form.duration} onChange={(event) => setForm({ ...form, duration: event.target.value })} />
              </Field>
              <Field label="Precio €" htmlFor="service-price">
                <Input id="service-price" inputMode="decimal" required value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
              </Field>
              <Field label="Depósito €" htmlFor="service-deposit">
                <Input id="service-deposit" inputMode="decimal" required value={form.deposit} onChange={(event) => setForm({ ...form, deposit: event.target.value })} />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
              Visible en la página pública
            </label>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
            <div className="flex gap-2">
              <Button type="submit" disabled={pending}>{pending ? "Guardando…" : editingId ? "Guardar cambios" : "Crear servicio"}</Button>
              {editingId ? (
                <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(emptyForm); }}>
                  Cancelar
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Servicios</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!loaded ? <p className="text-sm text-muted-foreground">Cargando servicios…</p> : null}
          {loaded && services.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay servicios.</p> : null}
          {services.map((service) => (
            <div key={service.id} className="border-b pb-3 last:border-0">
              <p className="text-sm font-medium">
                {service.name}
                {service.isActive ? "" : " · oculto"}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDuration(service.durationMinutes)} · {formatCents(service.priceCents, service.currency)} · depósito {formatCents(service.depositCents, service.currency)}
              </p>
              {service.description ? <p className="mt-1 text-xs text-muted-foreground">{service.description}</p> : null}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => edit(service)}>Editar</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => void hide(service)} disabled={!service.isActive}>Ocultar</Button>
                <Button type="button" size="sm" variant="destructive" onClick={() => void remove(service)}>Eliminar</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}
