"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_LABEL, SUBSCRIPTION_LABEL } from "@/lib/format";
import { formatCount, formatMonthly, planByKey } from "@/lib/plans";
import type { AdminTenant } from "@/lib/types";

export function SettingsPanel() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const [tenant, setTenant] = useState<AdminTenant | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [headerText, setHeaderText] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#111827");
  const [secondaryColor, setSecondaryColor] = useState("#F9FAFB");
  const [accentColor, setAccentColor] = useState("#6366F1");
  const [listed, setListed] = useState(true);
  const [depositsEnabled, setDepositsEnabled] = useState(true);
  const [minNoticeMinutes, setMinNoticeMinutes] = useState(0);
  const [bookingWindowDays, setBookingWindowDays] = useState(90);
  const [slotIntervalMinutes, setSlotIntervalMinutes] = useState(30);
  const [breakMinutes, setBreakMinutes] = useState(0);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [portalPending, setPortalPending] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void apiFetch<AdminTenant>(`/api/tenants/${slug}`)
      .then((next) => {
        if (!active) return;
        applyTenant(next);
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

  function applyTenant(next: AdminTenant) {
    setTenant(next);
    setName(next.name);
    setAddress(next.address ?? "");
    setHeaderText(next.headerText);
    setLogoUrl(next.logoUrl ?? "");
    setPrimaryColor(next.primaryColor);
    setSecondaryColor(next.secondaryColor);
    setAccentColor(next.accentColor);
    setListed(next.listed);
    setDepositsEnabled(next.depositsEnabled);
    setMinNoticeMinutes(next.minNoticeMinutes);
    setBookingWindowDays(next.bookingWindowDays);
    setSlotIntervalMinutes(next.slotIntervalMinutes);
    setBreakMinutes(next.breakMinutes);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError(null);
    try {
      const next = await apiFetch<AdminTenant>(`/api/tenants/${slug}/settings`, {
        method: "PATCH",
        body: JSON.stringify({
          name,
          address,
          headerText,
          logoUrl: logoUrl.trim() ? logoUrl.trim() : null,
          primaryColor,
          secondaryColor,
          accentColor,
          depositsEnabled,
          listed,
          minNoticeMinutes,
          bookingWindowDays,
          slotIntervalMinutes,
          breakMinutes,
          currentPassword,
          newPassword,
        }),
      });
      applyTenant(next);
      setCurrentPassword("");
      setNewPassword("");
      setSaved(true);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo guardar");
    } finally {
      setPending(false);
    }
  }

  async function openPortal() {
    if (!slug) return;
    setPortalPending(true);
    setPortalError(null);
    try {
      const result = await apiFetch<{ url: string }>(`/api/tenants/${slug}/billing/portal`, {
        method: "POST",
        body: JSON.stringify({ returnTo: `/dashboard/${slug}/settings` }),
      });
      window.location.assign(result.url);
    } catch (caught) {
      setPortalError(caught instanceof ApiClientError ? caught.message : "No se pudo abrir el portal");
      setPortalPending(false);
    }
  }

  const plan = planByKey(tenant?.planKey);

  return (
    <main className="flex flex-col gap-4 px-4 py-6">
      <Card>
        <CardHeader>
          <CardTitle>Configuración</CardTitle>
          <CardDescription>Nombre, dirección, colores, logo y si las citas piden anticipo.</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? <p role="alert" className="mb-3 text-sm text-destructive">{error}</p> : null}
          {!tenant && !error ? <p className="text-sm text-muted-foreground">Cargando…</p> : null}
          {tenant ? (
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                Dirección pública: /{tenant.slug} · Oficio: {NICHE_LABEL[tenant.niche]} · Plan {plan?.name ?? tenant.planKey}: {tenant.serviceCount}/{formatCount(tenant.maxServices)} servicios y {tenant.monthlyBookingCount}/{formatCount(tenant.maxBookingsPerMonth)} citas este mes.
              </p>
              <Field label="Nombre del negocio" htmlFor="business-name">
                <Input id="business-name" value={name} required onChange={(event) => setName(event.target.value)} />
              </Field>
              <Field label="Dirección" htmlFor="address" hint="Calle y ciudad. Se muestra en la ficha del cliente. Vacío la quita.">
                <Input id="address" value={address} maxLength={160} onChange={(event) => setAddress(event.target.value)} placeholder="Calle y ciudad" />
              </Field>
              <Field label="Texto de la cabecera" htmlFor="header-text" hint="Sale a la derecha del nombre, en la página del local. Vacío lo quita.">
                <Textarea id="header-text" value={headerText} maxLength={400} rows={3} onChange={(event) => setHeaderText(event.target.value)} />
              </Field>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5 size-5" checked={listed} onChange={(event) => setListed(event.target.checked)} />
                <span>
                  Mostrar la tienda a los clientes
                  <span className="mt-1 block text-xs text-muted-foreground">Si lo quitas, desaparece de Explorar y su página deja de abrirse. El panel y las citas siguen igual.</span>
                </span>
              </label>
              <Field label="Logo" htmlFor="logo" hint="Dirección https de una imagen. Vacío quita el logo.">
                <Input id="logo" value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)} placeholder="https://" />
              </Field>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Color primario" htmlFor="primary">
                  <Input id="primary" type="color" value={primaryColor} onChange={(event) => setPrimaryColor(event.target.value)} />
                </Field>
                <Field label="Color secundario" htmlFor="secondary">
                  <Input id="secondary" type="color" value={secondaryColor} onChange={(event) => setSecondaryColor(event.target.value)} />
                </Field>
                <Field label="Color de acento" htmlFor="accent">
                  <Input id="accent" type="color" value={accentColor} onChange={(event) => setAccentColor(event.target.value)} />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={depositsEnabled} onChange={(event) => setDepositsEnabled(event.target.checked)} />
                Pedir anticipo en las citas que lo tengan configurado
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Antelación mínima (minutos)" htmlFor="notice" hint="0 permite reservar hasta que empieza el hueco.">
                  <Input id="notice" type="number" min={0} max={10080} value={minNoticeMinutes} onChange={(event) => setMinNoticeMinutes(Number(event.target.value))} />
                </Field>
                <Field label="Días de agenda por delante" htmlFor="window" hint="Incluye el día de hoy.">
                  <Input id="window" type="number" min={1} max={365} value={bookingWindowDays} onChange={(event) => setBookingWindowDays(Number(event.target.value))} />
                </Field>
                <Field
                  label="Tramo entre citas (minutos)"
                  htmlFor="interval"
                  hint="Las horas libres se separan por estos minutos."
                >
                  <Input
                    id="interval"
                    type="number"
                    min={5}
                    max={240}
                    value={slotIntervalMinutes}
                    onChange={(event) => setSlotIntervalMinutes(Number(event.target.value))}
                  />
                </Field>
                <Field
                  label="Tiempo de descanso (minutos)"
                  htmlFor="break"
                  hint="Minutos libres al terminar una cita, antes de la siguiente. 0 hace que la siguiente empiece en cuanto acaba."
                >
                  <Input
                    id="break"
                    type="number"
                    min={0}
                    max={240}
                    value={breakMinutes}
                    onChange={(event) => setBreakMinutes(Number(event.target.value))}
                  />
                </Field>
              </div>
              <Field label="Contraseña actual" htmlFor="current-password" hint="Solo si vas a cambiarla.">
                <Input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
              </Field>
              <Field label="Nueva contraseña" htmlFor="new-password" hint="Mínimo 8 caracteres. Déjala vacía para no cambiarla.">
                <Input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
              </Field>
              {saved ? <p className="text-sm text-muted-foreground">Cambios guardados.</p> : null}
              <Button type="submit" disabled={pending} className="w-fit">
                {pending ? "Guardando…" : "Guardar"}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
      {tenant ? (
        <Card>
          <CardHeader>
            <CardTitle>Suscripción</CardTitle>
            <CardDescription>
              {plan
                ? `${plan.name}, ${formatMonthly(plan.priceCents)} al mes después de la prueba. Estado: ${SUBSCRIPTION_LABEL[tenant.subscriptionStatus]}.`
                : `Plan ${tenant.planKey}. Estado: ${SUBSCRIPTION_LABEL[tenant.subscriptionStatus]}.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {tenant.hasStripeCustomer ? (
              <>
                <p>Desde Stripe puedes cambiar de plan, cambiar la tarjeta, ver las facturas o cancelar. La cancelación se aplica al final del periodo.</p>
                {portalError ? <p role="alert" className="text-destructive">{portalError}</p> : null}
                <button
                  type="button"
                  onClick={() => void openPortal()}
                  disabled={portalPending}
                  className="w-fit rounded-full bg-[#6366F1] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                >
                  {portalPending ? "Abriendo Stripe…" : "Gestionar o cancelar suscripción"}
                </button>
              </>
            ) : (
              <p>Esta cuenta no tiene una suscripción en Stripe. El estado lo cambia un administrador.</p>
            )}
          </CardContent>
        </Card>
      ) : null}
    </main>
  );
}
