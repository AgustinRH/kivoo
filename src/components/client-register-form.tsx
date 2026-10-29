"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";

export function ClientRegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const claimToken = params.get("cita") ?? undefined;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ redirectTo: string }>("/api/auth/register-client", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          password,
          ...(claimToken && claimToken.length >= 8 ? { claimToken } : {}),
        }),
      });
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
          <CardTitle>Cuenta de cliente</CardTitle>
          <CardDescription>Guarda los locales a los que vas y consulta tus citas pendientes y el historial.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            {error ? (
              <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <Field label="Nombre" htmlFor="client-name">
              <Input id="client-name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required />
            </Field>
            <Field label="Email" htmlFor="client-email">
              <Input id="client-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </Field>
            <Field label="Contraseña" htmlFor="client-password" hint="Al menos 8 caracteres.">
              <Input id="client-password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} />
            </Field>
            <Button type="submit" disabled={pending}>
              {pending ? "Creando…" : "Crear cuenta"}
            </Button>
            <p className="text-sm text-muted-foreground">
              ¿Ya tienes cuenta?{" "}
              <Link href={claimToken ? `/login?next=/cita/${claimToken}` : "/login?next=/cuenta"} className="font-medium text-foreground underline-offset-4 hover:underline">
                Entra
              </Link>
            </p>
            <p className="text-sm text-muted-foreground">
              ¿Tienes un negocio?{" "}
              <Link href="/register" className="font-medium text-foreground underline-offset-4 hover:underline">
                Regístralo
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
