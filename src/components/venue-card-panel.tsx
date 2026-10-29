"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { appUrl } from "@/lib/app-url";
import { NICHE_LABEL } from "@/lib/format";
import type { AdminTenant } from "@/lib/types";

export function VenueCardPanel() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const [tenant, setTenant] = useState<AdminTenant | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const pageUrl = `${appUrl().origin}/${slug}`;

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void apiFetch<AdminTenant>(`/api/tenants/${slug}`)
      .then((next) => {
        if (active) setTenant(next);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(caught instanceof ApiClientError ? caught.message : "No se pudo cargar la carta");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void QRCode.toDataURL(pageUrl, { margin: 1, width: 360, errorCorrectionLevel: "M", color: { dark: "#111827", light: "#ffffff" } })
      .then((next) => {
        if (active) setQr(next);
      })
      .catch(() => {
        if (active) setQr(null);
      });
    return () => {
      active = false;
    };
  }, [pageUrl, slug]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function share() {
    const title = tenant?.name ?? "Reservas";
    if (navigator.share) {
      try {
        await navigator.share({ title, text: `Reserva tu cita en ${title}`, url: pageUrl });
        return;
      } catch {
        return;
      }
    }
    await copyLink();
  }

  return (
    <main className="flex flex-col gap-6 px-4 py-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-medium tracking-tight">Tu carta</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Muéstrala en el local o compártela. El código abre tu página de reservas.
        </p>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {!tenant && !error ? <p className="text-sm text-muted-foreground">Cargando la carta…</p> : null}
      {tenant ? (
        <div className="flex flex-col items-center gap-4">
          <article
            className="flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl border bg-card px-6 py-8 text-center shadow-sm"
            style={{ borderTopColor: tenant.accentColor, borderTopWidth: 6 }}
          >
            {tenant.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={tenant.logoUrl} alt="" referrerPolicy="no-referrer" className="size-20 rounded-2xl bg-white object-contain p-1 shadow-sm" />
            ) : (
              <span
                className="flex size-20 items-center justify-center rounded-2xl text-3xl font-medium text-white"
                style={{ backgroundColor: tenant.accentColor }}
              >
                {tenant.name.slice(0, 1)}
              </span>
            )}
            <div>
              <h2 className="text-2xl font-medium tracking-tight">{tenant.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{NICHE_LABEL[tenant.niche]}</p>
              {tenant.address ? <p className="mt-1 text-sm">{tenant.address}</p> : null}
            </div>
            {qr ? <img src={qr} alt={`Código para reservar en ${tenant.name}`} className="size-56 rounded-xl bg-white" /> : <div className="size-56" />}
            <div>
              <p className="text-sm font-medium">Reserva tu cita</p>
              <p className="mt-1 text-sm break-all text-muted-foreground">{pageUrl.replace(/^https?:\/\//, "")}</p>
            </div>
          </article>
          <div className="flex w-full max-w-sm flex-col gap-2 print:hidden sm:flex-row">
            <Button type="button" className="w-full" onClick={() => void copyLink()}>
              {copied ? "Enlace copiado" : "Copiar enlace"}
            </Button>
            <Button type="button" variant="outline" className="w-full" onClick={() => void share()}>
              Compartir
            </Button>
            <Button type="button" variant="outline" className="w-full" onClick={() => window.print()}>
              Imprimir
            </Button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
