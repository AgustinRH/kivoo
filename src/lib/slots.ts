import { minutesFromTime, timeFromMinutes } from "@/lib/time";

export function intersectHourRanges(
  shop: { startTime: string; endTime: string }[],
  person: { startTime: string; endTime: string }[],
): { startTime: string; endTime: string }[] {
  const ranges: { startTime: string; endTime: string }[] = [];
  for (const left of shop) {
    for (const right of person) {
      const start = Math.max(minutesFromTime(left.startTime), minutesFromTime(right.startTime));
      const end = Math.min(minutesFromTime(left.endTime), minutesFromTime(right.endTime));
      if (end > start) ranges.push({ startTime: timeFromMinutes(start), endTime: timeFromMinutes(end) });
    }
  }
  return ranges;
}

export type BusyWindow = { start: number; end: number };

/** Siguiente hora que se puede ofrecer después de una cita o un bloqueo. */
export function resumeAfter(busy: BusyWindow, interval: number): number {
  const duration = busy.end - busy.start;
  if (duration <= interval) return busy.start + interval;
  return busy.end + interval;
}

export function slotStartsInRange(
  open: number,
  close: number,
  duration: number,
  interval: number,
  busy: BusyWindow[],
): number[] {
  if (interval < 1 || duration < 1 || close - open < duration) return [];
  const slots: number[] = [];
  let cursor = open;
  for (let guard = 0; guard < 600 && cursor + duration <= close; guard += 1) {
    const end = cursor + duration;
    const hit = busy.find((item) => {
      const resume = resumeAfter(item, interval);
      const overlaps = cursor < item.end && end > item.start;
      const duringRest = cursor >= item.start && cursor < resume;
      return overlaps || duringRest;
    });
    if (!hit) {
      slots.push(cursor);
      cursor += interval;
      continue;
    }
    const jump = resumeAfter(hit, interval);
    cursor = jump > cursor ? jump : cursor + interval;
  }
  return slots;
}

export function offeredSlotLabels(
  ranges: { startTime: string; endTime: string }[],
  durationMinutes: number,
  intervalMinutes: number,
  busy: BusyWindow[],
): string[] {
  const labels = new Set<string>();
  for (const range of ranges) {
    for (const start of slotStartsInRange(
      minutesFromTime(range.startTime),
      minutesFromTime(range.endTime),
      durationMinutes,
      intervalMinutes,
      busy,
    )) {
      labels.add(timeFromMinutes(start));
    }
  }
  return [...labels].sort();
}
