"use client";

import { useCallback, useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { DateCalendar, type CalendarDayState } from "@/components/date-calendar";
import { RegularsPicker } from "@/components/regulars-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatDuration } from "@/lib/format";
import { durationChoices } from "@/lib/service-duration";
import type { BookingDto, ServiceDto } from "@/lib/types";

type StaffChoice = { id: string; name: string; isActive: boolean; serviceIds: string[] };

type SlotGroup = {
  key: string;
  serviceId: string;
  serviceName: string;
  minutes: number;
  staffId: string;
  staffName: string | null;
  slots: string[];
};

type PickedSlot = {
  serviceId: string;
  serviceName: string;
  minutes: number;
  staffId: string;
  staffName: string | null;
  time: string;
};

export function AvailableSlotsDialog({
  slug,
  open,
  onOpenChange,
  day,
  onDayChange,
  services,
  team,
  teamSize,
  onCreated,
}: {
  slug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  day: string;
  onDayChange: (day: string) => void;
  services: ServiceDto[];
  team: StaffChoice[];
  teamSize: number;
  onCreated: (booking: BookingDto) => void;
}) {
  const [month, setMonth] = useState(() => day.slice(0, 7));
  const [dayState, setDayState] = useState<Record<string, CalendarDayState>>({});
  const [groups, setGroups] = useState<SlotGroup[]>([]);
  const [closure, setClosure] = useState<"CLOSED" | "VACATION" | null>(null);
  const [slotsKey, setSlotsKey] = useState<string | null>(null);
  const [pick, setPick] = useState<PickedSlot | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const onMonthChange = useCallback((next: string) => {
    setMonth((current) => (current === next ? current : next));
  }, []);

  const seated = team.filter((person) => person.isActive).slice(0, Math.max(teamSize, 1));
  const requestKey = `${day}:${services.map((service) => service.id).join(",")}:${seated.map((person) => person.id).join(",")}`;

  useEffect(() => {
    setPick(null);
  }, [day]);

  useEffect(() => {
    if (!open || !slug || !month || services.length === 0) return;
    let active = true;
    const jobs = services.map(async (service) => {
      const minutes = durationChoices(service)[0] ?? service.durationMinutes;
      const people = seated.filter((person) => person.serviceIds.includes(service.id));
      const staffId = people.length === 1 ? people[0].id : "";
      const params = new URLSearchParams({ month, serviceId: service.id, duration: String(minutes) });
      if (staffId) params.set("staffId", staffId);
      const payload = await apiFetch<{ days: { date: string; state: CalendarDayState }[] }>(
        `/api/tenants/${slug}/bookings/walk-in?${params}`,
      );
      return payload.days;
    });
    void Promise.all(jobs)
      .then((lists) => {
        if (!active) return;
        const next: Record<string, CalendarDayState> = {};
        for (const days of lists) {
          for (const item of days) next[item.date] = mergeDay(next[item.date], item.state);
        }
        setDayState((current) => ({ ...current, ...next }));
      })
      .catch(() => {
        if (active) setDayState({});
      });
    return () => {
      active = false;
    };
  }, [open, slug, month, services, team, teamSize, reload]);

  useEffect(() => {
    if (!open || !slug || !day || services.length === 0) return;
    let active = true;
    setSlotsKey(null);
    const jobs = services.flatMap((service) => {
      const people = seated.filter((person) => person.serviceIds.includes(service.id));
      return durationChoices(service).flatMap((minutes) =>
        people.map(async (person) => {
          const params = new URLSearchParams({
            date: day,
            serviceId: service.id,
            duration: String(minutes),
            staffId: person.id,
          });
          const payload = await apiFetch<{ slots: string[]; closure: "CLOSED" | "VACATION" | null }>(
            `/api/tenants/${slug}/bookings/walk-in?${params}`,
          );
          const group: SlotGroup = {
            key: `${service.id}:${minutes}:${person.id}`,
            serviceId: service.id,
            serviceName: service.name,
            minutes,
            staffId: person.id,
            staffName: people.length > 1 ? person.name : null,
            slots: payload.slots,
          };
          return { group, closure: payload.closure };
        }),
      );
    });
    void Promise.all(jobs)
      .then((rows) => {
        if (!active) return;
        setGroups(rows.map((row) => row.group).filter((group) => group.slots.length > 0));
        setClosure(rows.find((row) => row.closure)?.closure ?? null);
        setSlotsKey(requestKey);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setGroups([]);
        setError(caught instanceof ApiClientError ? caught.message : "No se pudieron cargar los huecos");
        setSlotsKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [open, slug, day, services, team, teamSize, requestKey, reload]);

  async function addPerson(event: React.FormEvent) {
    event.preventDefault();
    if (!pick) return;
    setAdding(true);
    setError(null);
    try {
      const created = await apiFetch<BookingDto>(`/api/tenants/${slug}/bookings/walk-in`, {
        method: "POST",
        body: JSON.stringify({
          serviceId: pick.serviceId,
          customerName: name,
          customerPhone: phone,
          date: day,
          time: pick.time,
          durationMinutes: pick.minutes,
          staffId: pick.staffId,
          notes,
        }),
      });
      setName("");
      setPhone("");
      setNotes("");
      setPick(null);
      setSlotsKey(null);
      setReload((current) => current + 1);
      onCreated(created);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo añadir a la persona");
    } finally {
      setAdding(false);
    }
  }

  const ready = slotsKey === requestKey;
  const chosen = pick ? `${formatVisit(day)} · ${pick.time} · ${pick.serviceName}${pick.staffName ? ` · ${pick.staffName}` : ""} · ${formatDuration(pick.minutes)}` : "";

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Popup className="fixed bottom-0 left-0 z-50 max-h-[92dvh] w-full overflow-y-auto rounded-t-xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-card-foreground shadow-lg ring-1 ring-foreground/10 sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(36rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
          <Dialog.Title className="text-base font-medium">Citas disponibles</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            Elige el día y pulsa un hueco libre para apuntar a alguien.
          </Dialog.Description>
          <div className="mt-4 flex flex-col gap-4">
            <div>
              <p className="mb-1 text-sm">Día</p>
              <DateCalendar
                value={day}
                onChange={(next) => {
                  onDayChange(next);
                  setError(null);
                }}
                dayState={dayState}
                onMonthChange={onMonthChange}
              />
              <p className="mt-2 text-xs text-muted-foreground">En verde hay huecos libres. En rojo el día está completo. En gris, el local está cerrado.</p>
            </div>
            {services.length === 0 ? <p className="text-sm text-muted-foreground">Sin servicios activos.</p> : null}
            {services.length > 0 && !ready ? <p className="text-sm text-muted-foreground">Cargando huecos…</p> : null}
            {ready && groups.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {closure === "VACATION"
                  ? "Este día está de vacaciones."
                  : closure === "CLOSED"
                    ? "Este día está cerrado."
                    : "No hay huecos libres ese día."}
              </p>
            ) : null}
            {groups.map((group) => (
              <section key={group.key} className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">
                  {group.serviceName}
                  {group.staffName ? ` · ${group.staffName}` : ""}
                  {durationChoices(services.find((service) => service.id === group.serviceId) ?? services[0]).length > 1
                    ? ` · ${formatDuration(group.minutes)}`
                    : ""}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {group.slots.map((slot) => {
                    const selected = pick?.serviceId === group.serviceId && pick.minutes === group.minutes && pick.staffId === group.staffId && pick.time === slot;
                    return (
                      <Button
                        key={slot}
                        type="button"
                        size="sm"
                        variant={selected ? "default" : "outline"}
                        className="min-h-11 min-w-16"
                        onClick={() => {
                          setPick({
                            serviceId: group.serviceId,
                            serviceName: group.serviceName,
                            minutes: group.minutes,
                            staffId: group.staffId,
                            staffName: group.staffName,
                            time: slot,
                          });
                          setError(null);
                        }}
                      >
                        {slot}
                      </Button>
                    );
                  })}
                </div>
                {pick?.serviceId === group.serviceId && pick.minutes === group.minutes && pick.staffId === group.staffId ? (
                  <form className="grid gap-3 rounded-lg bg-muted p-3" onSubmit={(event) => void addPerson(event)}>
                    <p className="text-sm font-medium">{chosen}</p>
                    <RegularsPicker slug={slug} name={name} phone={phone} onPick={(person) => { setName(person.name); setPhone(person.phone); }} />
                    <label className="flex flex-col gap-1 text-sm">
                      Nombre
                      <Input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required minLength={2} />
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                      Teléfono
                      <Input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="tel" />
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                      Nota
                      <Input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Opcional" />
                    </label>
                    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" disabled={adding || name.trim().length < 2}>
                        {adding ? "Añadiendo…" : "Añadir en este hueco"}
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setPick(null)}>
                        Elegir otro hueco
                      </Button>
                    </div>
                  </form>
                ) : null}
              </section>
            ))}
            {!pick && error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <Dialog.Close className={buttonVariants({ variant: "outline" })}>Cerrar</Dialog.Close>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function mergeDay(current: CalendarDayState | undefined, next: CalendarDayState): CalendarDayState {
  if (!current) return next;
  if (current === "past" || next === "past") return "past";
  if (current === "window" || next === "window") return "window";
  if (current === "vacation" || next === "vacation") return "vacation";
  if (current === "free" || next === "free") return "free";
  if (current === "booked" || next === "booked") return "booked";
  if (current === "closed" && next === "closed") return "closed";
  return current === "closed" ? next : current;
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
