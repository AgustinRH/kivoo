"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { destinationForSession, type AccountSession } from "@/lib/panel-path";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? undefined;
  const requested = params.get("entrada");
  const entrada =
    requested === "cliente" || requested === "empresa"
      ? requested
      : next?.startsWith("/cuenta") || next?.startsWith("/cita")
        ? "cliente"
        : "empresa";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    params.get("error") === "forbidden" ? "Tu cuenta no puede entrar en esa zona." : null,
  );
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "forbidden") return;
    let active = true;
    void fetch("/api/auth/session", { credentials: "same-origin" })
      .then((response) => response.json() as Promise<{ session?: AccountSession | null }>)
      .then((payload) => {
        if (!active) return;
        const href = destinationForSession(payload.session ?? null, next);
        const here = `${window.location.pathname}${window.location.search}`;
        if (href && href !== here) router.replace(href);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [next]);


  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ redirectTo: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, next, entrada }),
      });
      router.push(result.redirectTo);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo iniciar sesión");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-col px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>{entrada === "cliente" ? "Entrar como cliente" : "Entrar como empresa"}</CardTitle>
          <CardDescription>
            {entrada === "cliente"
              ? "Entras a los locales, tus citas y tus favoritos."
              : "Entras al panel del negocio."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            {error ? (
              <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <Field label="Email" htmlFor="email">
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </Field>
            <Field label="Contraseña" htmlFor="password">
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </Field>
            <Button type="submit" disabled={pending}>
              {pending ? "Entrando…" : "Entrar"}
            </Button>
            {entrada === "cliente" ? (
              <p className="text-sm text-muted-foreground">
                ¿Todavía no tienes cuenta?{" "}
                <Link href="/cuenta/alta" className="font-medium text-foreground underline-offset-4 hover:underline">
                  Crea tu cuenta de cliente
                </Link>
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                ¿Todavía no tienes negocio?{" "}
                <Link href="/register" className="font-medium text-foreground underline-offset-4 hover:underline">
                  Regístralo
                </Link>
              </p>
            )}
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
