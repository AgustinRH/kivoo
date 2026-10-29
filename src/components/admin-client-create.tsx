"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { Field } from "@/components/field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";

export function AdminClientCreate() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function close() {
    setOpen(false);
    setName("");
    setEmail("");
    setPassword("");
    setError(null);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/admin/clients", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      close();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo crear el cliente");
      setPending(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <Button type="button" onClick={() => setOpen(true)}>Registrar cliente</Button>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Popup className="fixed bottom-0 left-0 z-50 max-h-[92dvh] w-full overflow-y-auto rounded-t-xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-card-foreground shadow-lg ring-1 ring-foreground/10 sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(32rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
          <Dialog.Title className="text-base font-medium">Registrar cliente</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            Creas la cuenta de quien reserva y paga. No pasa por el alta pública. Le das tú el email y la contraseña.
          </Dialog.Description>
          <form className="mt-4 flex flex-col gap-4" onSubmit={(event) => void onSubmit(event)}>
            <Field label="Nombre" htmlFor="client-name">
              <Input id="client-name" value={name} required minLength={2} maxLength={80} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="Email de acceso" htmlFor="client-email">
              <Input id="client-email" type="email" autoComplete="off" value={email} required onChange={(event) => setEmail(event.target.value)} />
            </Field>
            <Field label="Contraseña" htmlFor="client-password" hint="Mínimo 8 caracteres. Se la das tú al cliente.">
              <Input id="client-password" type="password" autoComplete="new-password" minLength={8} value={password} required onChange={(event) => setPassword(event.target.value)} />
            </Field>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending}>{pending ? "Creando…" : "Crear cuenta"}</Button>
              <Dialog.Close className={buttonVariants({ variant: "outline" })}>Cerrar</Dialog.Close>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
