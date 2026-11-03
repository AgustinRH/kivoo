"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { WEEKDAYS } from "@/lib/time";
import type { ServiceDto } from "@/lib/types";

type Hour = { dayOfWeek: number; startTime: string; endTime: string };
type Absence = { id: string; date: string; startTime: string | null; endTime: string | null; note: string | null; venueBlockId?: string | null };
type Person = {
  id: string;
  name: string;
  photoUrl: string | null;
  isActive: boolean;
  matchesVenue: boolean;
  serviceIds: string[];
  hours: Hour[];
  absences: Absence[];
};
type ShopBlock = { date: string; startTime: string; endTime: string; note: string | null };

function describeHours(hours: Hour[]) {
  return WEEKDAYS.map((day) => {
    const ranges = hours.filter((hour) => hour.dayOfWeek === day.dayOfWeek);
    if (ranges.length === 0) return null;
    return `${day.label} ${ranges.map((range) => `${range.startTime}–${range.endTime}`).join(", ")}`;
  }).filter((line): line is string => Boolean(line)).join(" · ");
}

const defaultDays = new Set([1, 2, 3, 4, 5]);

export function EquipoPanel() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const [services, setServices] = useState<ServiceDto[]>([]);
  const [team, setTeam] = useState<Person[]>([]);
  const [teamSize, setTeamSize] = useState(1);
  const [maxStaff, setMaxStaff] = useState(1);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [days, setDays] = useState<Set<number>>(new Set(defaultDays));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("18:00");
  const [matchesVenue, setMatchesVenue] = useState(false);
  const [shopHours, setShopHours] = useState<Hour[]>([]);
  const [shopBlocks, setShopBlocks] = useState<ShopBlock[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [absenceDate, setAbsenceDate] = useState("");
  const [absenceStart, setAbsenceStart] = useState("");
  const [absenceEnd, setAbsenceEnd] = useState("");
  const [absenceNote, setAbsenceNote] = useState("");

  async function reload() {
    const payload = await apiFetch<{ teamSize: number; maxStaff: number; staff: Person[] }>(`/api/tenants/${slug}/staff`);
    setTeam(payload.staff);
    setTeamSize(payload.teamSize);
    setMaxStaff(payload.maxStaff ?? 1);
  }

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void Promise.all([
      apiFetch<{ services: ServiceDto[] }>(`/api/tenants/${slug}/services`),
      apiFetch<{ teamSize: number; maxStaff: number; staff: Person[] }>(`/api/tenants/${slug}/staff`),
      apiFetch<{ days: Hour[] }>(`/api/tenants/${slug}/availability`),
      apiFetch<{ blocks: ShopBlock[] }>(`/api/tenants/${slug}/blocks`),
    ])
      .then(([nextServices, nextStaff, nextHours, nextBlocks]) => {
        if (!active) return;
        setServices(nextServices.services);
        setTeam(nextStaff.staff);
        setTeamSize(nextStaff.teamSize);
        setMaxStaff(nextStaff.maxStaff ?? 1);
        setShopHours(nextHours.days);
        setShopBlocks(nextBlocks.blocks);
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof ApiClientError ? caught.message : "No se pudo cargar el equipo");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  function resetForm() {
    setEditing(null);
    setName("");
    setPhotoUrl("");
    setServiceIds([]);
    setDays(new Set(defaultDays));
    setStartTime("09:00");
    setEndTime("18:00");
    setMatchesVenue(false);
  }

  function hoursPayload(): Hour[] {
    return WEEKDAYS.filter((day) => days.has(day.dayOfWeek)).map((day) => ({
      dayOfWeek: day.dayOfWeek,
      startTime,
      endTime,
    }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);
    const body = { name, photoUrl, serviceIds, hours: matchesVenue ? [] : hoursPayload(), matchesVenue, isActive: true };
    try {
      if (editing) {
        const current = team.find((person) => person.id === editing);
        await apiFetch(`/api/tenants/${slug}/staff/${editing}`, {
          method: "PATCH",
          body: JSON.stringify({ ...body, isActive: current?.isActive ?? true }),
        });
        setNotice("Persona actualizada.");
      } else {
        await apiFetch(`/api/tenants/${slug}/staff`, { method: "POST", body: JSON.stringify(body) });
        setNotice("Persona añadida.");
      }
      resetForm();
      await reload();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo guardar");
    } finally {
      setPending(false);
    }
  }

  function edit(person: Person) {
    setEditing(person.id);
    setName(person.name);
    setPhotoUrl(person.photoUrl ?? "");
    setServiceIds(person.serviceIds);
    const worked = new Set(person.hours.map((hour) => hour.dayOfWeek));
    setDays(worked);
    setStartTime(person.hours[0]?.startTime ?? "09:00");
    setEndTime(person.hours[0]?.endTime ?? "18:00");
    setMatchesVenue(person.matchesVenue);
  }

  async function hide(person: Person) {
    setError(null);
    try {
      await apiFetch(`/api/tenants/${slug}/staff/${person.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: person.name,
          photoUrl: person.photoUrl ?? "",
          serviceIds: person.serviceIds,
          hours: person.matchesVenue ? [] : person.hours,
          matchesVenue: person.matchesVenue,
          isActive: !person.isActive,
        }),
      });
      await reload();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo actualizar");
    }
  }

  async function remove(person: Person) {
    setError(null);
    try {
      const result = await apiFetch<{ hidden: boolean }>(`/api/tenants/${slug}/staff/${person.id}`, { method: "DELETE" });
      setNotice(result.hidden ? "Tiene citas, así que queda oculta." : "Persona eliminada.");
      if (editing === person.id) resetForm();
      await reload();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo eliminar");
    }
  }

  async function addAbsence(personId: string) {
    setError(null);
    try {
      await apiFetch(`/api/tenants/${slug}/staff/${personId}/absences`, {
        method: "POST",
        body: JSON.stringify({
          date: absenceDate,
          startTime: absenceStart || undefined,
          endTime: absenceEnd || undefined,
          note: absenceNote || undefined,
        }),
      });
      setAbsenceDate("");
      setAbsenceStart("");
      setAbsenceEnd("");
      setAbsenceNote("");
      await reload();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo guardar la ausencia");
    }
  }

  async function removeAbsence(personId: string, absenceId: string) {
    setError(null);
    try {
      await apiFetch(`/api/tenants/${slug}/staff/${personId}/absences/${absenceId}`, { method: "DELETE" });
      await reload();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo quitar la ausencia");
    }
  }

  const activeCount = team.filter((person) => person.isActive).length;
  const allowed = Math.min(teamSize, maxStaff);
  const roomForAnother = activeCount < allowed;

  async function chooseSize(size: number) {
    setError(null);
    setNotice(null);
    try {
      const next = await apiFetch<{ teamSize: number; maxStaff: number }>(`/api/tenants/${slug}/staff`, {
        method: "PATCH",
        body: JSON.stringify({ teamSize: size }),
      });
      setTeamSize(next.teamSize);
      setMaxStaff(next.maxStaff ?? maxStaff);
      if (!roomForAnother && size < teamSize) resetForm();
      setNotice(size === 1 ? "Atiende una persona. El cliente verá su nombre." : `Atienden ${size} personas.`);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo guardar el número");
    }
  }

  return (
    <main className="flex flex-col gap-4 px-4 py-6">
      <div>
        <p className="text-sm text-muted-foreground">Equipo</p>
        <h1 className="text-2xl font-medium tracking-tight">Quién atiende</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          El local no atiende por sí mismo. Tu plan incluye {maxStaff === 1 ? "1 persona" : `hasta ${maxStaff} personas`}. Cada cita queda a nombre de una de ellas, y sin nadie dado de alta no se pueden reservar horas. El horario del local sigue siendo el límite.
        </p>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
      <Card>
        <CardHeader>
          <CardTitle>Cuántas personas atienden</CardTitle>
          <CardDescription>
            {allowed === 1
              ? "Una persona. Las citas son suyas y el cliente ve su nombre."
              : `${allowed} personas. A las 10:00 pueden coincidir si las atienden personas distintas.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {Array.from({ length: maxStaff }, (_, index) => index + 1).map((size) => (
            <Button key={size} type="button" variant={size === allowed ? "default" : "outline"} onClick={() => void chooseSize(size)}>
              {size === 1 ? "1 persona" : `${size} personas`}
            </Button>
          ))}
        </CardContent>
      </Card>
      {activeCount === 0 ? (
        <p className="text-sm text-muted-foreground">Sin una persona dada de alta no se pueden reservar citas.</p>
      ) : null}
      {roomForAnother || editing ? (
      <Card>
        <CardHeader>
          <CardTitle>{editing ? "Editar persona" : "Nueva persona"}</CardTitle>
          <CardDescription>
            {editing ? "Cambios de esta persona." : `Puedes dar de alta hasta ${allowed}. Cada una hace sus servicios y tiene su horario.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4" onSubmit={(event) => void save(event)}>
            <label className="flex flex-col gap-1 text-sm">
              Nombre
              <Input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Foto
              <Input value={photoUrl} onChange={(event) => setPhotoUrl(event.target.value)} placeholder="https://" maxLength={500} />
            </label>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium">Servicios</legend>
              {services.map((service) => (
                <label key={service.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={serviceIds.includes(service.id)}
                    onChange={(event) => {
                      setServiceIds((current) =>
                        event.target.checked ? [...current, service.id] : current.filter((id) => id !== service.id),
                      );
                    }}
                  />
                  {service.name}
                  {service.isActive ? "" : " · oculto"}
                </label>
              ))}
            </fieldset>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium">Horario</legend>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={matchesVenue} onChange={(event) => setMatchesVenue(event.target.checked)} />
                Igual que el local
              </label>
              {matchesVenue ? (
                <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                  <p>{describeHours(shopHours) || "El local no tiene horario semanal."}</p>
                  {shopBlocks.length > 0 ? (
                    <p>
                      Pausas: {shopBlocks.map((block) => `${block.date} ${block.startTime}–${block.endTime}`).join(" · ")}
                    </p>
                  ) : (
                    <p>El local no tiene pausas sueltas.</p>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-3">
                    {WEEKDAYS.map((day) => (
                      <label key={day.dayOfWeek} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={days.has(day.dayOfWeek)}
                          onChange={(event) => {
                            setDays((current) => {
                              const next = new Set(current);
                              if (event.target.checked) next.add(day.dayOfWeek);
                              else next.delete(day.dayOfWeek);
                              return next;
                            });
                          }}
                        />
                        {day.label}
                      </label>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <label className="flex flex-col gap-1 text-sm">
                      Desde
                      <Input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} required />
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                      Hasta
                      <Input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} required />
                    </label>
                  </div>
                </>
              )}
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending || serviceIds.length === 0}>{pending ? "Guardando…" : editing ? "Guardar cambios" : "Añadir"}</Button>
              {editing ? (
                <Button type="button" variant="outline" onClick={resetForm}>Cancelar</Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>
      ) : null}
      {activeCount >= allowed && !editing ? (
        <p className="text-sm text-muted-foreground">
          {allowed < maxStaff
            ? "Para dar de alta a otra persona, sube el número de arriba."
            : allowed === 1
              ? "Para cambiar el nombre, el horario o los servicios, edita a esta persona."
              : "El equipo está completo. Oculta a alguien si quieres dar de alta a otra persona."}
        </p>
      ) : null}
      {team.map((person) => (
        <Card key={person.id}>
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              {person.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={person.photoUrl} alt="" referrerPolicy="no-referrer" className="size-10 rounded-full object-cover" />
              ) : null}
              {person.name}{person.isActive ? "" : " · oculta"}
            </CardTitle>
            <CardDescription>
              {person.matchesVenue ? "Igual que el local. " : ""}
              {person.hours.length === 0 ? "Sin horario." : describeHours(person.hours)}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm">
              {services.filter((service) => person.serviceIds.includes(service.id)).map((service) => service.name).join(", ") || "Sin servicios"}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => edit(person)}>Editar</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => void hide(person)}>{person.isActive ? "Ocultar" : "Mostrar"}</Button>
              <Button type="button" size="sm" variant="destructive" onClick={() => void remove(person)}>Eliminar</Button>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">Días libres y comidas</p>
              {person.absences.map((absence) => (
                <div key={absence.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    {absence.date}
                    {absence.startTime && absence.endTime ? ` · ${absence.startTime}–${absence.endTime}` : " · día entero"}
                    {absence.note ? ` · ${absence.note}` : ""}
                    {absence.venueBlockId ? " · pausa del local" : ""}
                  </span>
                  {absence.venueBlockId ? null : (
                    <Button type="button" size="sm" variant="outline" onClick={() => void removeAbsence(person.id, absence.id)}>Quitar</Button>
                  )}
                </div>
              ))}
              <div className="grid gap-2 sm:grid-cols-4">
                <Input type="date" value={absenceDate} onChange={(event) => setAbsenceDate(event.target.value)} aria-label="Fecha de ausencia" />
                <Input type="time" value={absenceStart} onChange={(event) => setAbsenceStart(event.target.value)} aria-label="Inicio de la ausencia" />
                <Input type="time" value={absenceEnd} onChange={(event) => setAbsenceEnd(event.target.value)} aria-label="Fin de la ausencia" />
                <Input value={absenceNote} onChange={(event) => setAbsenceNote(event.target.value)} placeholder="Nota" maxLength={160} />
              </div>
              <Button type="button" size="sm" variant="outline" disabled={!absenceDate} onClick={() => void addAbsence(person.id)}>Marcar ausencia</Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </main>
  );
}
