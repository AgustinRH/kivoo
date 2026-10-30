"use client";

import { useCallback, useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { DateCalendar, type CalendarDayState } from "@/components/date-calendar";
import { Button, buttonVariants } from "@/components/ui/button";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatDuration } from "@/lib/format";
import { madridDate, madridTime } from "@/lib/time";
import type { BookingDto } from "@/lib/types";

export function RescheduleDialog({
  slug,
  booking,
  open,
  onOpenChange,
  onMoved,
}: {
  slug: string;
  booking: BookingDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMoved: (booking: BookingDto) => void;
}) {
  const minutes = booking ? Math.round((new Date(booking.endsAt).getTime() - new Date(booking.startsAt).getTime()) / 60_000) : 0;
  const currentDay = booking ? madridDate(new Date(booking.startsAt)) : "";
  const currentTime = booking ? madridTime(new Date(booking.startsAt)) : "";
  const [day, setDay] = useState(currentDay);
  const [month, setMonth] = useState(() => currentDay.slice(0, 7));
  const [dayState, setDayState] = useState<Record<string, CalendarDayState>>({});
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsKey, setSlotsKey] = useState<string | null>(null);
  const [closure, setClosure] = useState<"CLOSED" | "VACATION" | null>(null);
  const [time, setTime] = useState("");
  const [moving, setMoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onMonthChange = useCallback((next: string) => {
    setMonth((current) => (current === next ? current : next));
  }, []);

  useEffect(() => {
    if (!booking) return;
    setDay(madridDate(new Date(booking.startsAt)));
    setMonth(madridDate(new Date(booking.startsAt)).slice(0, 7));
    setTime("");
    setError(null);
  }, [booking]);

  useEffect(() => {
    if (!open || !booking || !slug || !month || minutes < 5) return;
    let active = true;
    const params = slotQuery(booking, minutes, { month });
    void apiFetch<{ days: { date: string; state: CalendarDayState }[] }>(`/api/tenants/${slug}/bookings/walk-in?${params}`)
      .then((payload) => {
        if (!active) return;
        const next: Record<string, CalendarDayState> = {};
        for (const item of payload.days) next[item.date] = item.state;
        setDayState((current) => ({ ...current, ...next }));
      })
      .catch(() => {
        if (active) setDayState({});
      });
    return () => {
      active = false;
    };
  }, [open, booking, slug, month, minutes]);

  useEffect(() => {
    if (!open || !booking || !slug || !day || minutes < 5) return;
    let active = true;
    setSlotsKey(null);
    const params = slotQuery(booking, minutes, { date: day });
    const key = `${booking.id}:${day}:${minutes}`;
    void apiFetch<{ slots: string[]; closure: "CLOSED" | "VACATION" | null }>(`/api/tenants/${slug}/bookings/walk-in?${params}`)
      .then((payload) => {
        if (!active) return;
        setSlots(payload.slots);
        setClosure(payload.closure);
        setTime((current) => (payload.slots.includes(current) ? current : ""));
        setSlotsKey(key);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setSlots([]);
        setError(caught instanceof ApiClientError ? caught.message : "No se pudieron cargar los huecos");
        setSlotsKey(key);
      });
    return () => {
      active = false;
    };
  }, [open, booking, slug, day, minutes]);

  async function move(event: React.FormEvent) {
    event.preventDefault();
    if (!booking || !time) return;
    setMoving(true);
    setError(null);
    try {
      const updated = await apiFetch<BookingDto>(`/api/tenants/${slug}/bookings/${booking.id}`, {
        method: "PATCH",
        body: JSON.stringify({ date: day, time }),
      });
      onMoved(updated);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo mover la cita");
    } finally {
      setMoving(false);
    }
  }

  const ready = booking ? slotsKey === `${booking.id}:${day}:${minutes}` : false;
  const same = day === currentDay && time === currentTime;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Popup className="fixed bottom-0 left-0 z-50 max-h-[92dvh] w-full overflow-y-auto rounded-t-xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-card-foreground shadow-lg ring-1 ring-foreground/10 sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(36rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
          <Dialog.Title className="text-base font-medium">Cambiar hora</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            {booking
              ? `${booking.customerName} · ${booking.serviceName}${booking.staffName ? ` · ${booking.staffName}` : ""} · ${formatDuration(minutes)}. Ahora, ${formatVisit(currentDay)} a las ${currentTime}.`
              : "Elige otro hueco libre."}
          </Dialog.Description>
          {booking ? (
            <form className="mt-4 flex flex-col gap-4" onSubmit={(event) => void move(event)}>
              <div>
                <p className="mb-1 text-sm">Día</p>
                <DateCalendar value={day} onChange={setDay} dayState={dayState} onMonthChange={onMonthChange} />
              </div>
              {!ready ? <p className="text-sm text-muted-foreground">Cargando huecos…</p> : null}
              {ready && slots.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {closure === "VACATION" ? "Este día está de vacaciones." : closure === "CLOSED" ? "Este día está cerrado." : "No hay huecos libres ese día."}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {slots.map((slot) => (
                  <Button key={slot} type="button" size="sm" variant={slot === time ? "default" : "outline"} className="min-h-11 min-w-16" onClick={() => setTime(slot)}>
                    {slot}
                  </Button>
                ))}
              </div>
              {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={moving || !time || same}>
                  {moving ? "Moviendo…" : "Mover a este hueco"}
                </Button>
                <Dialog.Close className={buttonVariants({ variant: "outline" })}>Cerrar</Dialog.Close>
              </div>
            </form>
          ) : null}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function slotQuery(booking: BookingDto, minutes: number, extra: { month?: string; date?: string }): URLSearchParams {
  const params = new URLSearchParams({
    serviceId: booking.serviceId,
    duration: String(minutes),
    except: booking.id,
    exact: "1",
  });
  if (booking.staffId) params.set("staffId", booking.staffId);
  if (extra.month) params.set("month", extra.month);
  if (extra.date) params.set("date", extra.date);
  return params;
}

function formatVisit(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Madrid",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}
