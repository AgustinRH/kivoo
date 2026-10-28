import type { BookingStatusName, DepositStatusName, NicheName } from "@/lib/types";

export const NICHE_LABEL: Record<NicheName, string> = {
  AESTHETICS: "Estética, uñas y pestañas",
  BARBER: "Barberías y peluquerías",
  TATTOO: "Estudios de tatuaje y piercing",
  PHOTO: "Fotógrafos de estudio y eventos",
  TRAINING: "Entrenadores personales y fisioterapia",
  DETAILING: "Detailing y mantenimiento de vehículos",
  PET: "Mascotas",
  EDUCATION: "Educación",
  SALON: "Peluquería",
};

export const NICHE_SUMMARY: Record<NicheName, string> = {
  AESTHETICS: "Las reservas piden la zona, cómo lo quiere y si es la primera visita.",
  BARBER: "Las reservas piden largo, tipo de pelo, notas de color y si es la primera visita.",
  TATTOO: "Las reservas piden zona, tamaño, estilo, referencia, si es un retoque y si es un piercing.",
  PHOTO: "Las reservas piden el tipo de sesión, las personas, el lugar y una referencia.",
  TRAINING: "Las reservas piden el objetivo, el nivel y si es la primera sesión.",
  DETAILING: "Las reservas piden el vehículo, el tamaño, el trabajo y si es la primera visita.",
  PET: "Las reservas piden mascota, especie, raza, peso y notas de comportamiento.",
  EDUCATION: "Las reservas piden alumno, nivel, materia, tamaño del grupo y materiales.",
  SALON: "Las reservas piden largo, tipo de pelo, notas de color y si es la primera visita.",
};

export const SUBSCRIPTION_LABEL: Record<string, string> = {
  TRIALING: "En prueba",
  ACTIVE: "Activa",
  PAST_DUE: "Pago atrasado",
  CANCELED: "Cancelada",
  INCOMPLETE: "Sin confirmar",
};

export const BOOKING_STATUS_LABEL: Record<BookingStatusName, string> = {
  PENDING: "Pendiente",
  CONFIRMED: "Confirmada",
  CANCELLED: "Cancelada",
  COMPLETED: "Completada",
  NO_SHOW: "No asistió",
};

export const DEPOSIT_STATUS_LABEL: Record<DepositStatusName, string> = {
  NOT_REQUIRED: "Sin anticipo",
  PENDING: "Anticipo pendiente",
  PAID: "Anticipo cobrado",
  REFUNDED: "Anticipo devuelto",
  FAILED: "Cobro fallido",
};

export function formatCents(cents: number, currency: string): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return hours === 1 ? "1 hora" : `${hours} horas`;
  return `${hours} h ${rest} min`;
}

export function formatDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function foregroundFor(hex: string): string {
  const value = hex.replace("#", "");
  if (!/^[0-9A-Fa-f]{6}$/.test(value)) return "#f8f5ef";
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.62 ? "#1c1915" : "#f8f5ef";
}

export function eurosToCents(value: string): number {
  const amount = Number(value.replace(",", ".").trim());
  if (!Number.isFinite(amount)) {
    throw new Error("Importe no válido");
  }
  return Math.round(amount * 100);
}
