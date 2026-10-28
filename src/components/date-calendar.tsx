"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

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
}: {
  value: string;
  onChange: (date: string) => void;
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
        <p className="text-sm font-medium capitalize">{label}</p>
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
              disabled={day < today}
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
