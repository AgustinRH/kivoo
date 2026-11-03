"use client";

import { useEffect, useState } from "react";
import { apiFetch, ApiClientError } from "@/lib/api-client";

export function CustomizationRequest() {
  const [open, setOpen] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [pageAddress, setPageAddress] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  function close() {
    setOpen(false);
    setError(null);
    if (sent) {
      setSent(false);
      setBusinessName("");
      setContactName("");
      setEmail("");
      setPhone("");
      setPageAddress("");
      setMessage("");
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await apiFetch<{ ok: boolean }>("/api/personalizacion", {
        method: "POST",
        body: JSON.stringify({ businessName, contactName, email, phone, pageAddress, message, website }),
      });
      setSent(true);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo enviar la solicitud");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="mt-8 inline-flex h-11 items-center justify-center rounded-full bg-[#6366F1] px-5 text-sm font-medium text-white transition duration-200 hover:bg-[#4F46E5]"
        onClick={() => setOpen(true)}
      >
        Enviar solicitud
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/50 px-4 py-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="personalizar-titulo"
            className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id="personalizar-titulo" className="text-xl font-semibold tracking-tight">Enviar solicitud</h2>
              <button type="button" className="text-sm font-medium text-slate-500 hover:text-[#0F172A]" onClick={close}>
                Cerrar
              </button>
            </div>
            {sent ? (
              <p className="mt-4 text-sm leading-6 text-slate-600" role="status">
                Hemos recibido la solicitud. La revisaremos y te escribiremos a {email}.
              </p>
            ) : (
              <form onSubmit={(event) => void onSubmit(event)} className="mt-4 grid gap-3">
                <p className="text-sm leading-6 text-slate-600">Cuéntanos cómo quieres la página de tu comercio.</p>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Comercio
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    value={businessName}
                    onChange={(event) => setBusinessName(event.target.value)}
                    className="h-11 rounded-xl border border-slate-200 px-3 font-normal"
                    autoComplete="organization"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Tu nombre
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    value={contactName}
                    onChange={(event) => setContactName(event.target.value)}
                    className="h-11 rounded-xl border border-slate-200 px-3 font-normal"
                    autoComplete="name"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Email
                  <input
                    required
                    type="email"
                    maxLength={160}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="h-11 rounded-xl border border-slate-200 px-3 font-normal"
                    autoComplete="email"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Teléfono
                  <input
                    value={phone}
                    maxLength={30}
                    onChange={(event) => setPhone(event.target.value)}
                    className="h-11 rounded-xl border border-slate-200 px-3 font-normal"
                    inputMode="tel"
                    autoComplete="tel"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Tu página, si ya existe
                  <input
                    value={pageAddress}
                    maxLength={160}
                    onChange={(event) => setPageAddress(event.target.value)}
                    placeholder="kivoo.pro/tu-comercio"
                    className="h-11 rounded-xl border border-slate-200 px-3 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Qué quieres cambiar
                  <textarea
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={4}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Colores, textos, logo, fotos o una estructura distinta a la ficha estándar."
                    className="rounded-xl border border-slate-200 px-3 py-2 font-normal"
                  />
                </label>
                <label className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
                  Web
                  <input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
                </label>
                {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
                <button
                  type="submit"
                  disabled={pending}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-[#6366F1] px-5 text-sm font-medium text-white transition duration-200 hover:bg-[#4F46E5] disabled:opacity-60"
                >
                  {pending ? "Enviando…" : "Enviar solicitud"}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
