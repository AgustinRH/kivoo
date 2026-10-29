"use client";

import { Input } from "@/components/ui/input";
import { DEFAULT_OPENING_HOURS, WEEKDAYS, minutesFromTime, timeFromMinutes } from "@/lib/time";

export type TimeRange = { startTime: string; endTime: string };

export type OpeningDayDraft = {
  dayOfWeek: number;
  label: string;
  open: boolean;
  ranges: TimeRange[];
};

const EMPTY_RANGE: TimeRange = { startTime: "09:00", endTime: "18:00" };

function rangesFor(saved: TimeRange[]): TimeRange[] {
  return saved.length > 0 ? saved : [EMPTY_RANGE];
}

export function defaultOpeningDays(): OpeningDayDraft[] {
  return WEEKDAYS.map((day) => {
    const saved = DEFAULT_OPENING_HOURS.filter((item) => item.dayOfWeek === day.dayOfWeek);
    return {
      dayOfWeek: day.dayOfWeek,
      label: day.label,
      open: saved.length > 0,
      ranges: rangesFor(saved),
    };
  });
}

export function openingDaysFromSaved(saved: Array<TimeRange & { dayOfWeek: number }>): OpeningDayDraft[] {
  return WEEKDAYS.map((day) => {
    const matches = saved
      .filter((item) => item.dayOfWeek === day.dayOfWeek)
      .sort((left, right) => left.startTime.localeCompare(right.startTime));
    return {
      dayOfWeek: day.dayOfWeek,
      label: day.label,
      open: matches.length > 0,
      ranges: rangesFor(matches),
    };
  });
}

export function openingHoursPayload(days: OpeningDayDraft[]) {
  return {
    days: days
      .filter((day) => day.open)
      .flatMap((day) =>
        [...day.ranges]
          .sort((left, right) => left.startTime.localeCompare(right.startTime))
          .map((range) => ({ dayOfWeek: day.dayOfWeek, startTime: range.startTime, endTime: range.endTime })),
      ),
  };
}

function suggestedRange(ranges: TimeRange[]): TimeRange {
  const last = [...ranges].sort((left, right) => left.startTime.localeCompare(right.startTime)).at(-1);
  const after = minutesFromTime(last?.endTime ?? "14:00") + 60;
  const start = after + 180 <= 23 * 60 ? after : 17 * 60;
  const end = Math.min(start + 180, 23 * 60);
  if (end <= start) return { startTime: "17:00", endTime: "20:00" };
  return { startTime: timeFromMinutes(start), endTime: timeFromMinutes(end) };
}

export function OpeningHoursFields({
  days,
  onChange,
}: {
  days: OpeningDayDraft[];
  onChange: (dayOfWeek: number, patch: Partial<OpeningDayDraft>) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-medium">Horario semanal</legend>
      <p className="text-xs text-muted-foreground">
        Hora de Madrid. Un día puede partirse, por ejemplo de 09:00 a 14:00 y de 17:00 a 20:00. Los días sin marcar quedan cerrados todas las semanas.
      </p>
      {days.map((day) => (
        <div key={day.dayOfWeek} className="flex flex-col gap-2 rounded-lg border px-3 py-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-5"
              checked={day.open}
              onChange={(event) => onChange(day.dayOfWeek, { open: event.target.checked })}
            />
            {day.label}
            <span className="text-xs text-muted-foreground">{day.open ? "Abierto" : "Cerrado"}</span>
          </label>
          {day.open
            ? day.ranges.map((range, index) => (
                <div key={`${day.dayOfWeek}-${index}`} className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <Input
                    type="time"
                    aria-label={`${day.label} tramo ${index + 1} desde`}
                    value={range.startTime}
                    onChange={(event) => {
                      const ranges = day.ranges.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, startTime: event.target.value } : item,
                      );
                      onChange(day.dayOfWeek, { ranges });
                    }}
                  />
                  <Input
                    type="time"
                    aria-label={`${day.label} tramo ${index + 1} hasta`}
                    value={range.endTime}
                    onChange={(event) => {
                      const ranges = day.ranges.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, endTime: event.target.value } : item,
                      );
                      onChange(day.dayOfWeek, { ranges });
                    }}
                  />
                  {day.ranges.length > 1 ? (
                    <button
                      type="button"
                      className="h-8 px-2 text-sm text-muted-foreground underline-offset-4 hover:underline"
                      onClick={() => onChange(day.dayOfWeek, { ranges: day.ranges.filter((_, itemIndex) => itemIndex !== index) })}
                    >
                      Quitar
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              ))
            : null}
          {day.open && day.ranges.length < 3 ? (
            <button
              type="button"
              className="w-fit text-sm text-[#6366F1] underline-offset-4 hover:underline"
              onClick={() => onChange(day.dayOfWeek, { ranges: [...day.ranges, suggestedRange(day.ranges)] })}
            >
              Añadir tramo
            </button>
          ) : null}
        </div>
      ))}
    </fieldset>
  );
}
