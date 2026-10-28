"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_LABEL } from "@/lib/format";
import { NICHES, type NicheName } from "@/lib/types";

export function RegisterForm() {
  const router = useRouter();
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [niche, setNiche] = useState<NicheName>("SALON");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ redirectTo: string }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ ownerName, email, password, name, slug, niche }),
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
    <main className="mx-auto flex w-full max-w-md flex-col px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>Registrar negocio</CardTitle>
          <CardDescription>7 días gratis y, después, 19 €/mes. Stripe pide una tarjeta para empezar la prueba.</CardDescription>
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
            <Field label="Oficio" htmlFor="niche">
              <select
                id="niche"
                value={niche}
                onChange={(event) => setNiche(event.target.value as NicheName)}
                className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              >
                {NICHES.map((item) => (
                  <option key={item} value={item}>
                    {NICHE_LABEL[item]}
                  </option>
                ))}
              </select>
            </Field>
            <Button type="submit" disabled={pending} className="h-auto whitespace-normal py-2 text-center">
              {pending ? "Abriendo Stripe…" : "Empezar Prueba Gratis de 7 Días (luego 19 €/mes)"}
            </Button>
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
