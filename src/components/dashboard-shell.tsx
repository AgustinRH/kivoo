"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatMonthly, planByKey } from "@/lib/plans";
import { trialHasEnded } from "@/lib/subscription";
import type { AdminTenant } from "@/lib/types";

const LINKS = [
  { href: "", label: "Inicio / Agenda", short: "Agenda" },
  { href: "/services", label: "Servicios", short: "Servicios" },
  { href: "/availability", label: "Horarios", short: "Horarios" },
  { href: "/equipo", label: "Equipo", short: "Equipo" },
  { href: "/settings", label: "Configuración", short: "Ajustes" },
  { href: "/carta", label: "Tu carta", short: "Carta" },
] as const;

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const params = useParams<{ slug: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const slug = params.slug ?? "";
  const [pending, setPending] = useState(false);
  const [tenant, setTenant] = useState<AdminTenant | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [billingPending, setBillingPending] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void apiFetch<AdminTenant>(`/api/tenants/${slug}`)
      .then((next) => {
        if (active) setTenant(next);
      })
      .catch(() => {
        if (active) setTenant(null);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function openPortal() {
    setBillingPending(true);
    setBillingError(null);
    try {
      const result = await apiFetch<{ url: string }>(`/api/tenants/${slug}/billing/portal`, {
        method: "POST",
        body: JSON.stringify({ returnTo: `/dashboard/${slug}/settings` }),
      });
      window.location.assign(result.url);
    } catch (caught) {
      setBillingError(caught instanceof ApiClientError ? caught.message : "No se pudo abrir el portal");
      setBillingPending(false);
    }
  }

  async function reactivate() {
    setBillingPending(true);
    setBillingError(null);
    try {
      const result = await apiFetch<{ url: string }>(`/api/tenants/${slug}/billing`, { method: "POST" });
      window.location.assign(result.url);
    } catch (caught) {
      setBillingError(caught instanceof ApiClientError ? caught.message : "No se pudo abrir el pago");
      setBillingPending(false);
    }
  }

  async function logout() {
    setPending(true);
    try {
      await apiFetch<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  if (!slug) return null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col md:min-h-[calc(100vh-4rem)] md:flex-row">
      <aside className="hidden gap-2 border-b bg-card px-3 py-3 print:hidden md:flex md:w-56 md:flex-col md:border-r md:border-b-0 md:px-3 md:py-6">
        {LINKS.map((link) => {
          const href = `/dashboard/${slug}${link.href}`;
          const active = link.href === "" ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`rounded-lg px-3 py-2 text-sm whitespace-nowrap ${active ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {link.label}
            </Link>
          );
        })}
        <Link href={`/${slug}`} className="rounded-lg px-3 py-2 text-sm whitespace-nowrap text-muted-foreground hover:bg-muted">
          Ver página pública
        </Link>
        <Link href="/" className="rounded-lg px-3 py-2 text-sm whitespace-nowrap text-muted-foreground hover:bg-muted">
          Ver la página
        </Link>
        <button
          type="button"
          onClick={() => void logout()}
          disabled={pending}
          className="rounded-lg px-3 py-2 text-left text-sm whitespace-nowrap text-muted-foreground hover:bg-muted disabled:opacity-50"
        >
          {pending ? "Saliendo…" : "Cerrar sesión"}
        </button>
      </aside>
      <div className="flex items-center justify-between gap-3 border-b px-4 py-2 text-sm print:hidden md:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={`/${slug}`} className="font-medium">Página pública</Link>
          <Link href="/" className="font-medium">Ver la página</Link>
        </div>
        <button type="button" onClick={() => void logout()} disabled={pending} className="shrink-0 text-muted-foreground disabled:opacity-50">
          {pending ? "Saliendo…" : "Cerrar sesión"}
        </button>
      </div>
      <div className="min-w-0 flex-1 pb-24 md:pb-0">
        {tenant && !tenant.bookingsOpen ? (
          <div className="border-b bg-amber-50 px-4 py-3 text-sm text-amber-950 print:hidden">
            <p>
              {trialHasEnded({
                subscriptionStatus: tenant.subscriptionStatus,
                trialEndsAt: tenant.trialEndsAt ? new Date(tenant.trialEndsAt) : null,
              })
                ? "Tu prueba gratuita ha terminado y la suscripción no está activa. Las citas nuevas están bloqueadas."
                : `Para crear citas, activa la prueba gratuita de 7 días. Después son ${formatMonthly((planByKey(tenant.planKey) ?? planByKey("pro"))?.priceCents ?? 1900)}/mes.`}
            </p>
            {billingError ? <p className="mt-2 text-destructive">{billingError}</p> : null}
            {tenant.hasStripeCustomer && tenant.subscriptionStatus !== "CANCELED" ? (
              <button
                type="button"
                onClick={() => void openPortal()}
                disabled={billingPending}
                className="mt-2 rounded-full bg-[#6366F1] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
              >
                {billingPending ? "Abriendo Stripe…" : "Gestionar suscripción"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void reactivate()}
                disabled={billingPending}
                className="mt-2 rounded-full bg-[#6366F1] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
              >
                {billingPending
                  ? "Abriendo Stripe…"
                  : trialHasEnded({
                      subscriptionStatus: tenant.subscriptionStatus,
                      trialEndsAt: tenant.trialEndsAt ? new Date(tenant.trialEndsAt) : null,
                    })
                    ? "Reactivar suscripción"
                    : "Empezar prueba gratis"}
              </button>
            )}
          </div>
        ) : null}
        {children}
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t bg-card pb-[env(safe-area-inset-bottom)] print:hidden md:hidden">
        {LINKS.map((link) => {
          const href = `/dashboard/${slug}${link.href}`;
          const active = link.href === "" ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex min-h-14 items-center justify-center px-1 text-center text-xs font-medium ${active ? "text-primary" : "text-muted-foreground"}`}
            >
              {link.short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
