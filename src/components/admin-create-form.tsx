"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Field } from "@/components/field";
import { OpeningHoursFields, defaultOpeningDays, openingHoursPayload, type OpeningDayDraft } from "@/components/opening-hours-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_LABEL, NICHE_SUMMARY, slugify } from "@/lib/format";
import { PLANS, formatMonthly, isPlanKey, type PlanKey } from "@/lib/plans";
import { PUBLIC_NICHES, isPublicNiche, type PublicNicheName } from "@/lib/types";

const selectClass = "h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base md:h-9 md:text-sm";

export function AdminCreateForm() {
  const router = useRouter();
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [niche, setNiche] = useState<PublicNicheName>("BARBER");
  const [plan, setPlan] = useState<PlanKey>("estudio");
  const [hours, setHours] = useState<OpeningDayDraft[]>(defaultOpeningDays);
  const [depositsEnabled, setDepositsEnabled] = useState(true);
  const [subscriptionStatus, setSubscriptionStatus] = useState<"ACTIVE" | "TRIALING">("ACTIVE");
  const [trialEndsAt, setTrialEndsAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const tenant = await apiFetch<{ slug: string }>("/api/admin/tenants", {
        method: "POST",
        body: JSON.stringify({
          ownerName,
          email,
          password,
          name,
          slug,
          niche,
          plan,
          hours: openingHoursPayload(hours),
          depositsEnabled,
          subscriptionStatus,
          trialEndsAt: subscriptionStatus === "TRIALING" && trialEndsAt ? new Date(trialEndsAt).toISOString() : null,
        }),
      });
      router.push(`/super-admin/${tenant.slug}`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo crear el negocio");
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Nombre del dueño" htmlFor="owner-name">
        <Input id="owner-name" value={ownerName} required onChange={(event) => setOwnerName(event.target.value)} />
      </Field>
      <Field label="Email de acceso" htmlFor="owner-email">
        <Input id="owner-email" type="email" autoComplete="off" value={email} required onChange={(event) => setEmail(event.target.value)} />
      </Field>
      <Field label="Contraseña" htmlFor="owner-password" hint="Mínimo 8 caracteres. Se la das tú al negocio.">
        <Input id="owner-password" type="password" autoComplete="new-password" minLength={8} value={password} required onChange={(event) => setPassword(event.target.value)} />
      </Field>
      <Field label="Nombre del negocio" htmlFor="business-name">
        <Input
          id="business-name"
          value={name}
          required
          onChange={(event) => {
            const next = event.target.value;
            setName(next);
            if (!slugTouched) setSlug(slugify(next));
          }}
        />
      </Field>
      <Field label="Dirección pública" htmlFor="business-slug" hint="kivoo.pro/tu-negocio">
        <Input
          id="business-slug"
          value={slug}
          required
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) => {
            setSlugTouched(true);
            setSlug(slugify(event.target.value));
          }}
        />
      </Field>
      <Field label="Oficio" htmlFor="business-niche" hint={NICHE_SUMMARY[niche]}>
        <select id="business-niche" className={selectClass} value={niche} onChange={(event) => {
          if (isPublicNiche(event.target.value)) setNiche(event.target.value);
        }}>
          {PUBLIC_NICHES.map((item) => (
            <option key={item} value={item}>{NICHE_LABEL[item]}</option>
          ))}
        </select>
      </Field>
      <Field label="Plan" htmlFor="business-plan" hint="Los límites de servicios y citas salen del plan. Luego se pueden ajustar.">
        <select id="business-plan" className={selectClass} value={plan} onChange={(event) => {
          if (isPlanKey(event.target.value)) setPlan(event.target.value);
        }}>
          {PLANS.map((item) => (
            <option key={item.key} value={item.key}>
              {item.name} · {formatMonthly(item.priceCents)}/mes · {item.maxServices} servicios · {item.maxStaff === 1 ? "1 persona" : `${item.maxStaff} personas`}
            </option>
          ))}
        </select>
      </Field>
      <OpeningHoursFields
        days={hours}
        onChange={(dayOfWeek, patch) => {
          setHours((current) => current.map((day) => (day.dayOfWeek === dayOfWeek ? { ...day, ...patch } : day)));
        }}
      />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={depositsEnabled} onChange={(event) => setDepositsEnabled(event.target.checked)} />
        Puede pedir anticipo en las citas
      </label>
      <Field label="Suscripción" htmlFor="business-status" hint="Activa abre las citas ahora, sin pasar por Stripe.">
        <select
          id="business-status"
          className={selectClass}
          value={subscriptionStatus}
          onChange={(event) => setSubscriptionStatus(event.target.value === "TRIALING" ? "TRIALING" : "ACTIVE")}
        >
          <option value="ACTIVE">Activa</option>
          <option value="TRIALING">En prueba</option>
        </select>
      </Field>
      {subscriptionStatus === "TRIALING" ? (
        <Field label="Fin de la prueba" htmlFor="trial-end">
          <Input id="trial-end" type="datetime-local" required value={trialEndsAt} onChange={(event) => setTrialEndsAt(event.target.value)} />
        </Field>
      ) : null}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Creando…" : "Crear negocio"}</Button>
        <Link href="/super-admin" className="inline-flex h-8 items-center text-sm text-muted-foreground underline-offset-4 hover:underline">Volver</Link>
      </div>
    </form>
  );
}
