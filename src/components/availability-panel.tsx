"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { WEEKDAYS } from "@/lib/time";

type DayForm = { dayOfWeek: number; label: string; open: boolean; startTime: string; endTime: string };

function initialDays(saved: Array<{ dayOfWeek: number; startTime: string; endTime: string }>): DayForm[] {
  return WEEKDAYS.map((day) => {
    const match = saved.find((item) => item.dayOfWeek === day.dayOfWeek);
    return {
      dayOfWeek: day.dayOfWeek,
      label: day.label,
      open: Boolean(match),
      startTime: match?.startTime ?? "09:00",
      endTime: match?.endTime ?? "18:00",
    };
  });
}

export function AvailabilityPanel() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const [days, setDays] = useState<DayForm[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void apiFetch<{ days: Array<{ dayOfWeek: number; startTime: string; endTime: string }> }>(
      `/api/tenants/${slug}/availability`,
    )
      .then((payload) => {
        if (!active) return;
        setDays(initialDays(payload.days));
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

  function update(dayOfWeek: number, patch: Partial<DayForm>) {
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
        {
          method: "PUT",
          body: JSON.stringify({
            days: days
              .filter((day) => day.open)
              .map((day) => ({ dayOfWeek: day.dayOfWeek, startTime: day.startTime, endTime: day.endTime })),
          }),
        },
      );
      setDays(initialDays(payload.days));
      setNotice("Horarios guardados.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudieron guardar los horarios");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="px-4 py-6">
      <Card>
        <CardHeader>
          <CardTitle>Horarios</CardTitle>
          <CardDescription>Marca los días abiertos y la jornada. Los huecos se calculan con la duración de cada servicio.</CardDescription>
        </CardHeader>
        <CardContent>
          {!days ? <p className="text-sm text-muted-foreground">Cargando horarios…</p> : null}
          {days ? (
            <form onSubmit={onSubmit} className="flex flex-col gap-3">
              {days.map((day) => (
                <div key={day.dayOfWeek} className="grid items-center gap-2 sm:grid-cols-[9rem_auto_1fr_1fr]">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={day.open} onChange={(event) => update(day.dayOfWeek, { open: event.target.checked })} />
                    {day.label}
                  </label>
                  <span className="text-xs text-muted-foreground">{day.open ? "Abierto" : "Cerrado"}</span>
                  <Input type="time" value={day.startTime} disabled={!day.open} onChange={(event) => update(day.dayOfWeek, { startTime: event.target.value })} />
                  <Input type="time" value={day.endTime} disabled={!day.open} onChange={(event) => update(day.dayOfWeek, { endTime: event.target.value })} />
                </div>
              ))}
              {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
              {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
              <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar horarios"}</Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}
