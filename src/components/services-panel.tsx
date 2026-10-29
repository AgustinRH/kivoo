"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/field";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { eurosToCents, formatCents } from "@/lib/format";
import { durationSummary, type DurationModeName } from "@/lib/service-duration";
import type { AdminTenant, ServiceDto } from "@/lib/types";

const emptyForm = {
  name: "",
  description: "",
  durationMode: "FIXED" as DurationModeName,
  duration: "45",
  durationMin: "60",
  durationMax: "180",
  durationStep: "30",
  price: "40",
  deposit: "10",
  isActive: true,
};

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
  const [photo, setPhoto] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void apiFetch<AdminTenant>(`/api/tenants/${slug}`)
      .then((tenant) => {
        if (active) setPhoto(tenant.niche === "PHOTO");
      })
      .catch(() => {
        if (active) setPhoto(false);
      });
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
      durationMode: service.durationMode,
      duration: String(service.durationMinutes),
      durationMin: String(service.durationMinMinutes ?? service.durationMinutes),
      durationMax: String(service.durationMaxMinutes ?? service.durationMinutes),
      durationStep: String(service.durationStepMinutes ?? 30),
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
    const range = photo && form.durationMode === "RANGE";
    const body = {
      name: form.name,
      description: form.description,
      durationMode: range ? "RANGE" : "FIXED",
      durationMinutes: range ? Number(form.durationMin) : Number(form.duration),
      durationMinMinutes: range ? Number(form.durationMin) : null,
      durationMaxMinutes: range ? Number(form.durationMax) : null,
      durationStepMinutes: range ? Number(form.durationStep) : null,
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

  async function setVisible(service: ServiceDto, visible: boolean) {
    setError(null);
    try {
      const updated = await apiFetch<ServiceDto>(`/api/tenants/${slug}/services/${service.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: service.name,
          description: service.description ?? "",
          durationMode: service.durationMode,
          durationMinutes: service.durationMinutes,
          durationMinMinutes: service.durationMinMinutes,
          durationMaxMinutes: service.durationMaxMinutes,
          durationStepMinutes: service.durationStepMinutes,
          priceCents: service.priceCents,
          depositCents: service.depositCents,
          currency: service.currency,
          isActive: visible,
        }),
      });
      setServices((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setNotice(visible ? "Servicio visible en la página pública." : "Servicio oculto en la página pública.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : visible ? "No se pudo mostrar el servicio" : "No se pudo ocultar el servicio");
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
            {photo ? (
              <fieldset className="flex flex-wrap gap-4 text-sm">
                <legend className="mb-2 text-sm font-medium">Duración</legend>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" className="size-5" name="duration-mode" checked={form.durationMode === "FIXED"} onChange={() => setForm({ ...form, durationMode: "FIXED" })} />
                  Fija
                </label>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" className="size-5" name="duration-mode" checked={form.durationMode === "RANGE"} onChange={() => setForm({ ...form, durationMode: "RANGE" })} />
                  Mínimo y máximo
                </label>
              </fieldset>
            ) : null}
            {photo && form.durationMode === "RANGE" ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Mínimo (min)" htmlFor="service-min">
                  <Input id="service-min" type="number" min={5} max={480} required value={form.durationMin} onChange={(event) => setForm({ ...form, durationMin: event.target.value })} />
                </Field>
                <Field label="Máximo (min)" htmlFor="service-max">
                  <Input id="service-max" type="number" min={5} max={480} required value={form.durationMax} onChange={(event) => setForm({ ...form, durationMax: event.target.value })} />
                </Field>
                <Field label="Tramo (min)" htmlFor="service-step" hint="El cliente salta de este tramo en tramo.">
                  <Input id="service-step" type="number" min={5} max={240} required value={form.durationStep} onChange={(event) => setForm({ ...form, durationStep: event.target.value })} />
                </Field>
              </div>
            ) : (
              <Field label="Minutos" htmlFor="service-duration">
                <Input id="service-duration" type="number" min={5} required value={form.duration} onChange={(event) => setForm({ ...form, duration: event.target.value })} />
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Precio €" htmlFor="service-price" hint={photo && form.durationMode === "RANGE" ? "Precio de la duración mínima. El doble de tiempo cuesta el doble." : undefined}>
                <Input id="service-price" inputMode="decimal" required value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
              </Field>
              <Field label="Depósito €" htmlFor="service-deposit">
                <Input id="service-deposit" inputMode="decimal" required value={form.deposit} onChange={(event) => setForm({ ...form, deposit: event.target.value })} />
              </Field>
            </div>
            <label className="flex items-center gap-2 py-1 text-sm">
              <input type="checkbox" className="size-5" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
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
                {durationSummary(service)} · {formatCents(service.priceCents, service.currency)}{service.durationMode === "RANGE" ? " la duración mínima" : ""} · depósito {formatCents(service.depositCents, service.currency)}
              </p>
              {service.description ? <p className="mt-1 text-xs text-muted-foreground">{service.description}</p> : null}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => edit(service)}>Editar</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => void setVisible(service, !service.isActive)}>
                  {service.isActive ? "Ocultar" : "Mostrar"}
                </Button>
                <Button type="button" size="sm" variant="destructive" onClick={() => void remove(service)}>Eliminar</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}
