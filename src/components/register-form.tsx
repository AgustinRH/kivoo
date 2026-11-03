"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Field } from "@/components/field";
import { OpeningHoursFields, defaultOpeningDays, openingHoursPayload, type OpeningDayDraft } from "@/components/opening-hours-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_LABEL, NICHE_SUMMARY } from "@/lib/format";
import { PLANS, formatCount, formatMonthly, isPlanKey, planByKey, type PlanKey } from "@/lib/plans";
import { PUBLIC_NICHES, isPublicNiche, type PublicNicheName } from "@/lib/types";

export function RegisterForm() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-md px-4 py-12 text-sm text-muted-foreground">Cargando…</main>}>
      <RegisterFormInner />
    </Suspense>
  );
}

function RegisterFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("oficio");
  const requestedPlan = params.get("plan");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [niche, setNiche] = useState<PublicNicheName>(isPublicNiche(requested) ? requested : "BARBER");
  const [plan, setPlan] = useState<PlanKey>(isPlanKey(requestedPlan) ? requestedPlan : "pro");
  const [hours, setHours] = useState<OpeningDayDraft[]>(defaultOpeningDays);
  const chosen = planByKey(plan) ?? PLANS[1];
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ redirectTo: string }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ ownerName, email, password, name, slug, niche, plan, hours: openingHoursPayload(hours) }),
      });
      if (result.redirectTo.startsWith("http")) {
        window.location.assign(result.redirectTo);
        return;
      }
      router.push(result.redirectTo);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo crear la cuenta");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>Registrar negocio</CardTitle>
          <CardDescription>
            Plan {chosen.name}: 7 días gratis y, después, {formatMonthly(chosen.priceCents)}/mes. Hasta {chosen.maxServices} servicios, {formatCount(chosen.maxBookingsPerMonth)} citas al mes y {chosen.maxStaff === 1 ? "1 persona" : `hasta ${chosen.maxStaff} personas`}. Stripe pide una tarjeta para empezar la prueba.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            {error ? (
              <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <Field label="Tu nombre" htmlFor="ownerName">
              <Input id="ownerName" autoComplete="name" value={ownerName} onChange={(event) => setOwnerName(event.target.value)} required />
            </Field>
            <Field label="Email" htmlFor="email">
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </Field>
            <Field label="Contraseña" htmlFor="password" hint="Mínimo 8 caracteres.">
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </Field>
            <Field label="Nombre del negocio" htmlFor="business">
              <Input id="business" value={name} onChange={(event) => setName(event.target.value)} required />
            </Field>
            <Field label="Dirección pública" htmlFor="slug" hint="kivoo.pro/tu-negocio">
              <Input
                id="slug"
                value={slug}
                onChange={(event) => setSlug(event.target.value.toLowerCase())}
                autoCapitalize="none"
                spellCheck={false}
                required
              />
            </Field>
            <Field label="Plan" htmlFor="plan" hint={chosen.audience}>
              <select
                id="plan"
                value={plan}
                onChange={(event) => {
                  if (isPlanKey(event.target.value)) setPlan(event.target.value);
                }}
                className="h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base md:h-8 md:text-sm"
              >
                {PLANS.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.name} · {formatMonthly(item.priceCents)}/mes · {item.maxServices} servicios · {item.maxStaff === 1 ? "1 persona" : `${item.maxStaff} personas`}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Oficio" htmlFor="niche" hint={NICHE_SUMMARY[niche]}>
              <select
                id="niche"
                value={niche}
                onChange={(event) => {
                  if (isPublicNiche(event.target.value)) setNiche(event.target.value);
                }}
                className="h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base md:h-8 md:text-sm"
              >
                {PUBLIC_NICHES.map((item) => (
                  <option key={item} value={item}>
                    {NICHE_LABEL[item]}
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
            <Button type="submit" disabled={pending} className="h-auto whitespace-normal py-2 text-center">
              {pending ? "Abriendo Stripe…" : `Empezar Prueba Gratis de 7 Días (luego ${formatMonthly(chosen.priceCents)}/mes)`}
            </Button>
            <p className="text-sm text-muted-foreground">
              Privacidad, condiciones y contrato de encargado están en borrador. Este formulario no pide aceptarlos.
            </p>
            <p className="text-sm text-muted-foreground">
              ¿Ya tienes cuenta?{" "}
              <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
                Inicia sesión
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
