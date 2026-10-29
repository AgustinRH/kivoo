"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_LABEL, NICHE_SUMMARY, SUBSCRIPTION_LABEL } from "@/lib/format";
import { PLANS, formatMonthly, isPlanKey, planByKey, type PlanKey } from "@/lib/plans";
import { PUBLIC_NICHES, SUBSCRIPTION_STATUSES, isNicheName, type ManagedTenant, type NicheName, type SubscriptionStatusName } from "@/lib/types";

const selectClass = "h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base md:h-9 md:text-sm";

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminTenantForm() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params.slug ?? "";
  const [tenant, setTenant] = useState<ManagedTenant | null>(null);
  const [name, setName] = useState("");
  const [niche, setNiche] = useState<NicheName>("BARBER");
  const [depositsEnabled, setDepositsEnabled] = useState(true);
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#111827");
  const [secondaryColor, setSecondaryColor] = useState("#F9FAFB");
  const [accentColor, setAccentColor] = useState("#6366F1");
  const [planKey, setPlanKey] = useState<PlanKey>("estudio");
  const [maxServices, setMaxServices] = useState(50);
  const [maxBookingsPerMonth, setMaxBookingsPerMonth] = useState(1000);
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatusName>("ACTIVE");
  const [trialEndsAt, setTrialEndsAt] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [confirmSlug, setConfirmSlug] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [portalPending, setPortalPending] = useState(false);
  const [deletePending, setDeletePending] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void apiFetch<ManagedTenant>(`/api/admin/tenants/${slug}`)
      .then((next) => {
        if (!active) return;
        setTenant(next);
        setName(next.name);
        setNiche(next.niche);
        setDepositsEnabled(next.depositsEnabled);
        setLogoUrl(next.logoUrl ?? "");
        setPrimaryColor(next.primaryColor);
        setSecondaryColor(next.secondaryColor);
        setAccentColor(next.accentColor);
        if (isPlanKey(next.planKey)) setPlanKey(next.planKey);
        setMaxServices(next.maxServices);
        setMaxBookingsPerMonth(next.maxBookingsPerMonth);
        setSubscriptionStatus(next.subscriptionStatus);
        setTrialEndsAt(toLocalInput(next.trialEndsAt));
        setOwnerName(next.owner?.name ?? "");
        setOwnerEmail(next.owner?.email ?? "");
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(caught instanceof ApiClientError ? caught.message : "No se pudo cargar el negocio");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const nicheOptions: NicheName[] = (PUBLIC_NICHES as readonly string[]).includes(niche) ? [...PUBLIC_NICHES] : [niche, ...PUBLIC_NICHES];

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError(null);
    try {
      const next = await apiFetch<ManagedTenant>(`/api/admin/tenants/${slug}`, {
        method: "PATCH",
        body: JSON.stringify({
          name,
          niche,
          depositsEnabled,
          logoUrl: logoUrl.trim() ? logoUrl.trim() : null,
          primaryColor,
          secondaryColor,
          accentColor,
          planKey,
          maxServices,
          maxBookingsPerMonth,
          subscriptionStatus,
          trialEndsAt: trialEndsAt ? new Date(trialEndsAt).toISOString() : null,
          ownerName,
          ownerEmail,
          ownerPassword,
        }),
      });
      setTenant(next);
      setOwnerPassword("");
      setSaved(true);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudieron guardar los cambios");
    } finally {
      setPending(false);
    }
  }

  async function openPortal() {
    setPortalPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ url: string }>(`/api/tenants/${slug}/billing/portal`, {
        method: "POST",
        body: JSON.stringify({ returnTo: `/super-admin/${slug}` }),
      });
      window.location.assign(result.url);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo abrir Stripe");
      setPortalPending(false);
    }
  }

  async function onDelete() {
    setDeletePending(true);
    setError(null);
    try {
      await apiFetch<{ ok: boolean }>(`/api/admin/tenants/${slug}`, {
        method: "DELETE",
        body: JSON.stringify({ confirmSlug }),
      });
      router.push("/super-admin");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo borrar el negocio");
      setDeletePending(false);
    }
  }

  if (!tenant && !error) {
    return <p className="text-sm text-muted-foreground">Cargando negocio…</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      {tenant ? (
        <p className="text-sm text-muted-foreground">
          {tenant.bookingsOpen ? "Las citas nuevas están abiertas." : "Las citas nuevas están bloqueadas."}
          {` ${tenant.serviceCount} servicios · ${tenant.bookingCount} reservas.`}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3 text-sm">
        <Link href={`/dashboard/${slug}`} className="font-medium underline-offset-4 hover:underline">Panel del negocio</Link>
        <Link href={`/dashboard/${slug}/services`} className="underline-offset-4 hover:underline">Servicios</Link>
        <Link href={`/dashboard/${slug}/availability`} className="underline-offset-4 hover:underline">Horarios</Link>
        <Link href={`/${slug}`} className="underline-offset-4 hover:underline">Página pública</Link>
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Nombre del negocio" htmlFor="name">
          <Input id="name" value={name} required onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="Oficio" htmlFor="niche" hint={`${NICHE_SUMMARY[niche]} Las citas ya guardadas conservan sus datos.`}>
          <select id="niche" className={selectClass} value={niche} onChange={(event) => {
            if (isNicheName(event.target.value)) setNiche(event.target.value);
          }}>
            {nicheOptions.map((item) => (
              <option key={item} value={item}>{NICHE_LABEL[item]}</option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={depositsEnabled} onChange={(event) => setDepositsEnabled(event.target.checked)} />
          Puede pedir anticipo en las citas
        </label>
        <Field label="Logo" htmlFor="logo" hint="Opcional. URL http o https.">
          <Input id="logo" type="url" value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)} />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Primario" htmlFor="primary"><Input id="primary" type="color" value={primaryColor} onChange={(event) => setPrimaryColor(event.target.value)} className="h-9 p-1" /></Field>
          <Field label="Secundario" htmlFor="secondary"><Input id="secondary" type="color" value={secondaryColor} onChange={(event) => setSecondaryColor(event.target.value)} className="h-9 p-1" /></Field>
          <Field label="Acento" htmlFor="accent"><Input id="accent" type="color" value={accentColor} onChange={(event) => setAccentColor(event.target.value)} className="h-9 p-1" /></Field>
        </div>
        <Field label="Plan" htmlFor="plan" hint={planByKey(planKey)?.audience ?? "Los números de abajo se pueden dejar distintos al plan."}>
          <select id="plan" className={selectClass} value={planKey} onChange={(event) => {
            if (!isPlanKey(event.target.value)) return;
            const next = planByKey(event.target.value);
            setPlanKey(event.target.value);
            if (!next) return;
            setMaxServices(next.maxServices);
            setMaxBookingsPerMonth(next.maxBookingsPerMonth);
          }}>
            {PLANS.map((item) => (
              <option key={item.key} value={item.key}>{item.name} · {formatMonthly(item.priceCents)}/mes</option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Máximo de servicios" htmlFor="max-services">
            <Input id="max-services" type="number" min={1} max={500} value={maxServices} onChange={(event) => setMaxServices(Number(event.target.value))} />
          </Field>
          <Field label="Reservas al mes" htmlFor="max-bookings">
            <Input id="max-bookings" type="number" min={1} max={100000} value={maxBookingsPerMonth} onChange={(event) => setMaxBookingsPerMonth(Number(event.target.value))} />
          </Field>
        </div>
        <Field label="Estado de la suscripción" htmlFor="status" hint={tenant?.hasStripeCustomer ? "Si paga por Stripe, el siguiente aviso de Stripe puede volver a escribir este estado." : "Este negocio no tiene cliente en Stripe. El estado que guardes aquí es el que vale."}>
          <select id="status" className={selectClass} value={subscriptionStatus} onChange={(event) => {
            const next = event.target.value;
            if ((SUBSCRIPTION_STATUSES as readonly string[]).includes(next)) setSubscriptionStatus(next as SubscriptionStatusName);
          }}>
            {SUBSCRIPTION_STATUSES.map((item) => (
              <option key={item} value={item}>{SUBSCRIPTION_LABEL[item]}</option>
            ))}
          </select>
        </Field>
        <Field label="Fin de la prueba" htmlFor="trial" hint="Obligatorio si el estado es En prueba.">
          <Input id="trial" type="datetime-local" value={trialEndsAt} onChange={(event) => setTrialEndsAt(event.target.value)} />
        </Field>
        <Field label="Nombre del dueño" htmlFor="owner-name">
          <Input id="owner-name" value={ownerName} required onChange={(event) => setOwnerName(event.target.value)} />
        </Field>
        <Field label="Email de acceso" htmlFor="owner-email">
          <Input id="owner-email" type="email" autoComplete="off" value={ownerEmail} required onChange={(event) => setOwnerEmail(event.target.value)} />
        </Field>
        <Field label="Nueva contraseña" htmlFor="owner-password" hint={tenant?.owner ? "Déjala vacía para no cambiarla." : "Este negocio no tiene dueño. La contraseña es obligatoria."}>
          <Input id="owner-password" type="password" autoComplete="new-password" value={ownerPassword} onChange={(event) => setOwnerPassword(event.target.value)} />
        </Field>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {saved ? <p className="text-sm text-emerald-700">Cambios guardados.</p> : null}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</Button>
          {tenant?.hasStripeCustomer ? (
            <Button type="button" variant="outline" disabled={portalPending} onClick={() => void openPortal()}>
              {portalPending ? "Abriendo Stripe…" : "Gestionar suscripción en Stripe"}
            </Button>
          ) : null}
        </div>
      </form>
      <section className="rounded-xl border border-destructive/30 p-4">
        <h2 className="text-sm font-medium">Borrar negocio</h2>
        <p className="mt-1 text-sm text-muted-foreground">Se eliminan la cuenta, los servicios, los horarios y las reservas. Escribe {slug} para confirmar.</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Input value={confirmSlug} onChange={(event) => setConfirmSlug(event.target.value)} aria-label="Confirmar dirección" className="max-w-xs" />
          <Button type="button" variant="destructive" disabled={deletePending || confirmSlug !== slug} onClick={() => void onDelete()}>
            {deletePending ? "Borrando…" : "Borrar"}
          </Button>
        </div>
      </section>
    </div>
  );
}
