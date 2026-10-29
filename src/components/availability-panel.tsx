"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { OpeningHoursFields, openingDaysFromSaved, openingHoursPayload, type OpeningDayDraft } from "@/components/opening-hours-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { addCalendarDays, todayInBusinessZone } from "@/lib/time";

type ClosureKind = "CLOSED" | "VACATION";

type ClosureRow = { date: string; kind: ClosureKind; note: string | null };

type BlockRow = { id: string; date: string; startTime: string; endTime: string; note: string | null };

type ClosureGroup = { from: string; to: string; kind: ClosureKind; note: string | null; dates: string[] };

function groupClosures(rows: ClosureRow[]): ClosureGroup[] {
  const groups: ClosureGroup[] = [];
  for (const row of rows) {
    const last = groups.at(-1);
    if (last && last.kind === row.kind && last.note === row.note && addCalendarDays(last.to, 1) === row.date) {
      last.to = row.date;
      last.dates.push(row.date);
      continue;
    }
    groups.push({ from: row.date, to: row.date, kind: row.kind, note: row.note, dates: [row.date] });
  }
  return groups;
}

function formatCivil(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
}

function formatSpan(group: ClosureGroup): string {
  if (group.from === group.to) return formatCivil(group.from);
  return `${formatCivil(group.from)} – ${formatCivil(group.to)}`;
}

export function AvailabilityPanel() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const [days, setDays] = useState<OpeningDayDraft[] | null>(null);
  const [closures, setClosures] = useState<ClosureRow[] | null>(null);
  const [blocks, setBlocks] = useState<BlockRow[] | null>(null);
  const [blockDate, setBlockDate] = useState(todayInBusinessZone());
  const [blockStart, setBlockStart] = useState("16:00");
  const [blockEnd, setBlockEnd] = useState("18:00");
  const [blockNote, setBlockNote] = useState("");
  const [from, setFrom] = useState(todayInBusinessZone());
  const [to, setTo] = useState(todayInBusinessZone());
  const [kind, setKind] = useState<ClosureKind>("CLOSED");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [closurePending, setClosurePending] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void Promise.all([
      apiFetch<{ days: Array<{ dayOfWeek: number; startTime: string; endTime: string }> }>(`/api/tenants/${slug}/availability`),
      apiFetch<{ closures: ClosureRow[] }>(`/api/tenants/${slug}/closures`),
      apiFetch<{ blocks: BlockRow[] }>(`/api/tenants/${slug}/blocks`),
    ])
      .then(([hours, closed, blocked]) => {
        if (!active) return;
        setDays(openingDaysFromSaved(hours.days));
        setClosures(closed.closures);
        setBlocks(blocked.blocks);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(caught instanceof ApiClientError ? caught.message : "No se pudieron cargar los horarios");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  function update(dayOfWeek: number, patch: Partial<OpeningDayDraft>) {
    setDays((current) => current?.map((day) => (day.dayOfWeek === dayOfWeek ? { ...day, ...patch } : day)) ?? current);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!days) return;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const payload = await apiFetch<{ days: Array<{ dayOfWeek: number; startTime: string; endTime: string }> }>(
        `/api/tenants/${slug}/availability`,
        { method: "PUT", body: JSON.stringify(openingHoursPayload(days)) },
      );
      setDays(openingDaysFromSaved(payload.days));
      setNotice("Horario semanal guardado.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudieron guardar los horarios");
    } finally {
      setPending(false);
    }
  }

  async function markClosed(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setClosurePending(true);
    setError(null);
    setNotice(null);
    try {
      const payload = await apiFetch<{ closures: ClosureRow[] }>(`/api/tenants/${slug}/closures`, {
        method: "POST",
        body: JSON.stringify({ from, to, kind, note }),
      });
      setClosures(payload.closures);
      setNote("");
      setNotice(kind === "VACATION" ? "Días marcados como vacaciones." : "Días marcados como cerrados.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudieron marcar esos días");
    } finally {
      setClosurePending(false);
    }
  }

  async function clearGroup(dates: string[]) {
    setClosurePending(true);
    setError(null);
    setNotice(null);
    try {
      const payload = await apiFetch<{ closures: ClosureRow[] }>(`/api/tenants/${slug}/closures`, {
        method: "DELETE",
        body: JSON.stringify({ dates }),
      });
      setClosures(payload.closures);
      setNotice("Días abiertos otra vez.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudieron abrir esos días");
    } finally {
      setClosurePending(false);
    }
  }

  async function markBlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setClosurePending(true);
    setError(null);
    setNotice(null);
    try {
      const payload = await apiFetch<{ blocks: BlockRow[] }>(`/api/tenants/${slug}/blocks`, {
        method: "POST",
        body: JSON.stringify({ date: blockDate, startTime: blockStart, endTime: blockEnd, note: blockNote }),
      });
      setBlocks(payload.blocks);
      setBlockNote("");
      setNotice("Horas bloqueadas.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudieron bloquear esas horas");
    } finally {
      setClosurePending(false);
    }
  }

  async function clearBlock(id: string) {
    setClosurePending(true);
    setError(null);
    setNotice(null);
    try {
      const payload = await apiFetch<{ blocks: BlockRow[] }>(`/api/tenants/${slug}/blocks`, {
        method: "DELETE",
        body: JSON.stringify({ ids: [id] }),
      });
      setBlocks(payload.blocks);
      setNotice("Horas abiertas otra vez.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudieron abrir esas horas");
    } finally {
      setClosurePending(false);
    }
  }

  const groups = closures ? groupClosures(closures) : [];

  return (
    <main className="flex flex-col gap-4 px-4 py-6">
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
      <Card>
        <CardHeader>
          <CardTitle>Horario semanal</CardTitle>
          <CardDescription>Se repite cada semana. Un día puede tener varios tramos y los huecos salen de la duración de cada servicio.</CardDescription>
        </CardHeader>
        <CardContent>
          {!days ? <p className="text-sm text-muted-foreground">Cargando horarios…</p> : null}
          {days ? (
            <form onSubmit={onSubmit} className="flex flex-col gap-3">
              <OpeningHoursFields days={days} onChange={update} />
              <Button type="submit" disabled={pending} className="w-fit">{pending ? "Guardando…" : "Guardar horario"}</Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Días cerrados y vacaciones</CardTitle>
          <CardDescription>
            Cierra el día entero, o varios días seguidos, sin cambiar el horario de cada semana. Las citas que ya existan siguen en la agenda.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form onSubmit={markClosed} className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm">
                Desde
                <Input type="date" required value={from} onChange={(event) => setFrom(event.target.value)} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Hasta
                <Input type="date" required value={to} onChange={(event) => setTo(event.target.value)} />
              </label>
            </div>
            <label className="flex flex-col gap-1 text-sm">
              Motivo
              <select
                className="h-11 rounded-lg border bg-background px-2 text-base md:h-8 md:text-sm"
                value={kind}
                onChange={(event) => setKind(event.target.value === "VACATION" ? "VACATION" : "CLOSED")}
              >
                <option value="CLOSED">Cerrado</option>
                <option value="VACATION">Vacaciones</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Nota
              <Input value={note} maxLength={160} placeholder="Opcional. Solo la ves tú." onChange={(event) => setNote(event.target.value)} />
            </label>
            <Button type="submit" disabled={closurePending} className="w-fit">
              {closurePending ? "Guardando…" : "Marcar días"}
            </Button>
          </form>
          {!closures ? <p className="text-sm text-muted-foreground">Cargando días cerrados…</p> : null}
          {closures && groups.length === 0 ? <p className="text-sm text-muted-foreground">No hay días cerrados por delante.</p> : null}
          <ul className="flex flex-col gap-2">
            {groups.map((group) => (
              <li key={`${group.from}-${group.kind}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
                <span>
                  {formatSpan(group)} · {group.kind === "VACATION" ? "Vacaciones" : "Cerrado"}
                  {group.note ? ` · ${group.note}` : ""}
                </span>
                <Button type="button" size="sm" variant="outline" disabled={closurePending} onClick={() => void clearGroup(group.dates)}>
                  Abrir
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Bloquear horas de un día</CardTitle>
          <CardDescription>
            Por ejemplo, este jueves de 16:00 a 18:00. El resto del día sigue abierto y el horario semanal no cambia. Las citas ya guardadas siguen en la agenda.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form onSubmit={markBlock} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Fecha
              <Input type="date" required value={blockDate} onChange={(event) => setBlockDate(event.target.value)} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm">
                Desde
                <Input type="time" required value={blockStart} onChange={(event) => setBlockStart(event.target.value)} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Hasta
                <Input type="time" required value={blockEnd} onChange={(event) => setBlockEnd(event.target.value)} />
              </label>
            </div>
            <label className="flex flex-col gap-1 text-sm">
              Nota
              <Input value={blockNote} maxLength={160} placeholder="Opcional. Solo la ves tú." onChange={(event) => setBlockNote(event.target.value)} />
            </label>
            <Button type="submit" disabled={closurePending} className="w-fit">
              {closurePending ? "Guardando…" : "Bloquear horas"}
            </Button>
          </form>
          {!blocks ? <p className="text-sm text-muted-foreground">Cargando horas bloqueadas…</p> : null}
          {blocks && blocks.length === 0 ? <p className="text-sm text-muted-foreground">No hay horas bloqueadas.</p> : null}
          <ul className="flex flex-col gap-2">
            {(blocks ?? []).map((block) => (
              <li key={block.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
                <span>
                  {formatCivil(block.date)} · {block.startTime}–{block.endTime}
                  {block.note ? ` · ${block.note}` : ""}
                </span>
                <Button type="button" size="sm" variant="outline" disabled={closurePending} onClick={() => void clearBlock(block.id)}>
                  Abrir
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </main>
  );
}
