/** Festivos nacionales de España. No incluye los de cada comunidad o municipio. */

export type NationalHoliday = { date: string; name: string };

export function spanishNationalHolidays(year: number): NationalHoliday[] {
  const easter = easterSunday(year);
  return [
    { date: civil(year, 1, 1), name: "Año Nuevo" },
    { date: civil(year, 1, 6), name: "Reyes" },
    { date: addDays(easter, -2), name: "Viernes Santo" },
    { date: civil(year, 5, 1), name: "Día del Trabajo" },
    { date: civil(year, 8, 15), name: "Asunción" },
    { date: civil(year, 10, 12), name: "Fiesta Nacional" },
    { date: civil(year, 11, 1), name: "Todos los Santos" },
    { date: civil(year, 12, 6), name: "Día de la Constitución" },
    { date: civil(year, 12, 8), name: "Inmaculada Concepción" },
    { date: civil(year, 12, 25), name: "Navidad" },
  ];
}

function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return civil(year, month, day);
}

function civil(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return civil(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}
