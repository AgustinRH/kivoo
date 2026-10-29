"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export type CalendarDayState = "open" | "closed" | "vacation" | "past" | "window" | "free" | "booked";

function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function startOfToday(): Date {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

export function DateCalendar({
  value,
  onChange,
  dayState = {},
  onMonthChange,
}: {
  value: string;
  onChange: (date: string) => void;
  dayState?: Record<string, CalendarDayState>;
  onMonthChange?: (month: string) => void;
}) {
  const initial = value ? new Date(`${value}T12:00:00`) : new Date();
  const [cursor, setCursor] = useState(() => new Date(initial.getFullYear(), initial.getMonth(), 1));
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const mondayIndex = firstWeekday === 0 ? 6 : firstWeekday - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = isoDate(startOfToday());
  const label = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" }).format(cursor);
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;

  useEffect(() => {
    onMonthChange?.(monthKey);
  }, [monthKey, onMonthChange]);

  const cells: Array<string | null> = [
    ...Array.from({ length: mondayIndex }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => isoDate(new Date(year, month, index + 1))),
  ];

  return (
    <div className="rounded-lg border p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setCursor(new Date(year, month - 1, 1))}>
          Anterior
        </Button>
        <p className="min-w-0 text-center text-sm font-medium capitalize">{label}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => setCursor(new Date(year, month + 1, 1))}>
          Siguiente
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
        {["L", "M", "X", "J", "V", "S", "D"].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, index) =>
          day ? (
            <Button
              key={day}
              type="button"
              size="sm"
              variant={day === value ? "default" : "ghost"}
              className={`h-10 w-full min-w-0 shrink px-0 md:h-8 ${dayTone(day === value, dayState[day])}`}
              disabled={day < today || isUnavailable(dayState[day])}
              title={dayTitle(dayState[day])}
              aria-label={dayLabel(day, dayState[day])}
              onClick={() => onChange(day)}
            >
              {Number(day.slice(-2))}
            </Button>
          ) : (
            <span key={`empty-${index}`} />
          ),
        )}
      </div>
    </div>
  );
}

function isUnavailable(state: CalendarDayState | undefined): boolean {
  return state === "closed" || state === "vacation" || state === "window" || state === "past";
}

function dayTone(selected: boolean, state: CalendarDayState | undefined): string {
  if (selected) return "";
  if (state === "free") return "bg-emerald-100 text-emerald-950 hover:bg-emerald-200";
  if (state === "booked") return "bg-red-100 text-red-950 hover:bg-red-200";
  return "";
}

function dayTitle(state: CalendarDayState | undefined): string | undefined {
  if (state === "closed") return "Cerrado";
  if (state === "vacation") return "Vacaciones";
  if (state === "window") return "Fuera de la agenda";
  if (state === "past") return "Día pasado";
  if (state === "free") return "Hay citas libres";
  if (state === "booked") return "Abierto, sin citas libres";
  return undefined;
}

function dayLabel(day: string, state: CalendarDayState | undefined): string {
  const title = dayTitle(state);
  const number = String(Number(day.slice(-2)));
  return title ? `${number}, ${title}` : number;
}
