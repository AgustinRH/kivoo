"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { BOOKING_STATUS_LABEL, DEPOSIT_STATUS_LABEL } from "@/lib/format";
import type { BookingStatusName, DepositStatusName } from "@/lib/types";

const selectClass = "h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base md:h-9 md:text-sm";

export type AdminBookingDraft = {
  id: string;
  customerName: string;
  customerPhone: string;
  notes: string;
  status: BookingStatusName;
  depositStatus: DepositStatusName;
  depositCents: number;
  currency: string;
  date: string;
  time: string;
  serviceName: string;
  tenantName: string;
  summary: string;
  fields: { name: string; label: string; kind: "text" | "textarea" | "number" | "boolean" | "url"; value: string | boolean }[];
};

export type AdminClientEditorProps = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
  paidLabel: string;
  favorites: { tenantId: string; name: string; slug: string; niche: string; savedAt: string }[];
  bookings: AdminBookingDraft[];
};

export function AdminClientEditor(props: AdminClientEditorProps) {
  const router = useRouter();
  const [name, setName] = useState(props.name);
  const [email, setEmail] = useState(props.email);
  const [password, setPassword] = useState("");
  const [bookings, setBookings] = useState(props.bookings);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  function fail(caught: unknown, fallback: string) {
    setError(caught instanceof ApiClientError ? caught.message : fallback);
  }

  async function saveAccount(event: React.FormEvent) {
    event.preventDefault();
    setPending("account");
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/admin/clients/${props.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name, email, password }),
      });
      setPassword("");
      setNotice("Cuenta actualizada.");
      router.refresh();
    } catch (caught) {
      fail(caught, "No se pudo guardar la cuenta");
    } finally {
      setPending(null);
    }
  }

  async function removeAccount() {
    if (!window.confirm("¿Eliminar esta cuenta? Las citas siguen en el comercio, ya sin cliente.")) return;
    setPending("delete-account");
    setError(null);
    try {
      await apiFetch(`/api/admin/clients/${props.id}`, { method: "DELETE" });
      router.push("/super-admin/clientes");
      router.refresh();
    } catch (caught) {
      fail(caught, "No se pudo eliminar la cuenta");
      setPending(null);
    }
  }

  async function removeFavorite(tenantId: string) {
    setPending(tenantId);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/admin/clients/${props.id}/favorites/${tenantId}`, { method: "DELETE" });
      setNotice("Local quitado de sus guardados.");
      router.refresh();
    } catch (caught) {
      fail(caught, "No se pudo quitar el local");
    } finally {
      setPending(null);
    }
  }

  function patchBooking(id: string, patch: Partial<AdminBookingDraft>) {
    setBookings((current) => current.map((booking) => (booking.id === id ? { ...booking, ...patch } : booking)));
  }

  async function saveBooking(booking: AdminBookingDraft) {
    setPending(booking.id);
    setError(null);
    setNotice(null);
    try {
      const customFields: Record<string, string | boolean> = {};
      for (const field of booking.fields) customFields[field.name] = field.value;
      await apiFetch(`/api/admin/clients/${props.id}/bookings/${booking.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          customerName: booking.customerName,
          customerPhone: booking.customerPhone,
          notes: booking.notes,
          status: booking.status,
          depositStatus: booking.depositStatus,
          depositCents: booking.depositCents,
          date: booking.date,
          time: booking.time,
          customFields,
        }),
      });
      setNotice("Cita actualizada.");
      router.refresh();
    } catch (caught) {
      fail(caught, "No se pudo guardar la cita");
    } finally {
      setPending(null);
    }
  }

  async function removeBooking(bookingId: string) {
    if (!window.confirm("¿Eliminar esta cita del comercio y de la cuenta?")) return;
    setPending(bookingId);
    setError(null);
    try {
      await apiFetch(`/api/admin/clients/${props.id}/bookings/${bookingId}`, { method: "DELETE" });
      setBookings((current) => current.filter((booking) => booking.id !== bookingId));
      setNotice("Cita eliminada.");
      router.refresh();
    } catch (caught) {
      fail(caught, "No se pudo eliminar la cita");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
      <section className="rounded-xl border px-4 py-4">
        <h2 className="text-sm font-medium">Cuenta</h2>
        <form className="mt-3 flex flex-col gap-4" onSubmit={(event) => void saveAccount(event)}>
          <Field label="Nombre" htmlFor="account-name">
            <Input id="account-name" value={name} required minLength={2} maxLength={80} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Email" htmlFor="account-email">
            <Input id="account-email" type="email" value={email} required onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <Field label="Nueva contraseña" htmlFor="account-password" hint="Vacía la deja como está. Mínimo 8 caracteres si la cambias.">
            <Input id="account-password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <p className="text-xs text-muted-foreground">Alta {props.createdAt}. Último cambio {props.updatedAt}. Anticipos cobrados: {props.paidLabel}.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending !== null}>{pending === "account" ? "Guardando…" : "Guardar cuenta"}</Button>
            <Button type="button" variant="destructive" disabled={pending !== null} onClick={() => void removeAccount()}>Eliminar cliente</Button>
          </div>
        </form>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Locales guardados</h2>
        {props.favorites.length === 0 ? <p className="text-sm text-muted-foreground">No ha guardado ningún local.</p> : null}
        <ul className="flex flex-col gap-2">
          {props.favorites.map((favorite) => (
            <li key={favorite.tenantId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm">
              <div>
                <p className="font-medium">{favorite.name}</p>
                <p className="text-xs text-muted-foreground">/{favorite.slug} · {favorite.niche} · guardado {favorite.savedAt}</p>
              </div>
              <Button type="button" size="sm" variant="outline" disabled={pending !== null} onClick={() => void removeFavorite(favorite.tenantId)}>Quitar</Button>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium">Citas</h2>
        {bookings.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no tiene citas.</p> : null}
        {bookings.map((booking) => (
          <form key={booking.id} className="flex flex-col gap-3 rounded-xl border px-4 py-3" onSubmit={(event) => { event.preventDefault(); void saveBooking(booking); }}>
            <p className="text-sm font-medium">{booking.serviceName} · {booking.tenantName}</p>
            <p className="text-xs text-muted-foreground">{booking.summary}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nombre en la cita" htmlFor={`name-${booking.id}`}>
                <Input id={`name-${booking.id}`} value={booking.customerName} required minLength={2} onChange={(event) => patchBooking(booking.id, { customerName: event.target.value })} />
              </Field>
              <Field label="Teléfono" htmlFor={`phone-${booking.id}`}>
                <Input id={`phone-${booking.id}`} value={booking.customerPhone} onChange={(event) => patchBooking(booking.id, { customerPhone: event.target.value })} />
              </Field>
              <Field label="Fecha" htmlFor={`date-${booking.id}`}>
                <Input id={`date-${booking.id}`} type="date" value={booking.date} required onChange={(event) => patchBooking(booking.id, { date: event.target.value })} />
              </Field>
              <Field label="Hora" htmlFor={`time-${booking.id}`}>
                <Input id={`time-${booking.id}`} type="time" value={booking.time} required onChange={(event) => patchBooking(booking.id, { time: event.target.value })} />
              </Field>
              <Field label="Estado" htmlFor={`status-${booking.id}`}>
                <select id={`status-${booking.id}`} className={selectClass} value={booking.status} onChange={(event) => patchBooking(booking.id, { status: event.target.value as BookingStatusName })}>
                  {(Object.keys(BOOKING_STATUS_LABEL) as BookingStatusName[]).map((status) => (
                    <option key={status} value={status}>{BOOKING_STATUS_LABEL[status]}</option>
                  ))}
                </select>
              </Field>
              <Field label="Anticipo" htmlFor={`deposit-${booking.id}`}>
                <select id={`deposit-${booking.id}`} className={selectClass} value={booking.depositStatus} onChange={(event) => patchBooking(booking.id, { depositStatus: event.target.value as DepositStatusName })}>
                  {(Object.keys(DEPOSIT_STATUS_LABEL) as DepositStatusName[]).map((status) => (
                    <option key={status} value={status}>{DEPOSIT_STATUS_LABEL[status]}</option>
                  ))}
                </select>
              </Field>
              <Field label="Importe del anticipo (céntimos)" htmlFor={`cents-${booking.id}`}>
                <Input id={`cents-${booking.id}`} type="number" min={0} value={booking.depositCents} onChange={(event) => patchBooking(booking.id, { depositCents: Number(event.target.value) })} />
              </Field>
              <Field label="Nota" htmlFor={`notes-${booking.id}`}>
                <Input id={`notes-${booking.id}`} value={booking.notes} onChange={(event) => patchBooking(booking.id, { notes: event.target.value })} />
              </Field>
            </div>
            {booking.fields.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {booking.fields.map((field) => (
                  <Field key={field.name} label={field.label} htmlFor={`${booking.id}-${field.name}`}>
                    {field.kind === "boolean" ? (
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          id={`${booking.id}-${field.name}`}
                          type="checkbox"
                          checked={field.value === true}
                          onChange={(event) => patchBooking(booking.id, {
                            fields: booking.fields.map((item) => item.name === field.name ? { ...item, value: event.target.checked } : item),
                          })}
                        />
                        Sí
                      </label>
                    ) : (
                      <Input
                        id={`${booking.id}-${field.name}`}
                        value={typeof field.value === "string" ? field.value : ""}
                        onChange={(event) => patchBooking(booking.id, {
                          fields: booking.fields.map((item) => item.name === field.name ? { ...item, value: event.target.value } : item),
                        })}
                      />
                    )}
                  </Field>
                ))}
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={pending !== null}>{pending === booking.id ? "Guardando…" : "Guardar cita"}</Button>
              <Button type="button" size="sm" variant="destructive" disabled={pending !== null} onClick={() => void removeBooking(booking.id)}>Eliminar cita</Button>
            </div>
          </form>
        ))}
      </section>
    </div>
  );
}
