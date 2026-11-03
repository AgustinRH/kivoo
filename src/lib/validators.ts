import { z } from "zod";
import { normalizeGoogleMapsUrl } from "@/lib/google-maps";
import { PLAN_KEYS } from "@/lib/plans";
import { NICHES, PUBLIC_NICHES, SUBSCRIPTION_STATUSES, type NicheName } from "@/lib/types";

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Usa un color hexadecimal de 6 dígitos");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((value) => (value ? value : undefined))
  .superRefine((value, ctx) => {
    if (!value) return;
    try {
      const url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        ctx.addIssue({ code: "custom", message: "La URL debe usar http o https" });
      }
    } catch {
      ctx.addIssue({ code: "custom", message: "URL no válida" });
    }
  });

const petFieldsSchema = z.object({
  petName: z.string().trim().min(1, "Indica el nombre de la mascota").max(80),
  species: z.string().trim().min(1, "Indica la especie").max(40),
  breed: optionalText(80),
  weightKg: z.number().min(0.1).max(200).optional(),
  behaviorNotes: optionalText(500),
});

const tattooFieldsSchema = z.object({
  bodyPlacement: z.string().trim().min(1, "Indica la zona del cuerpo").max(80),
  sizeCm: z.number().positive().max(200),
  style: z.string().trim().min(1, "Indica el estilo").max(80),
  referenceImageUrl: optionalUrl,
  isTouchUp: z.boolean(),
  isPiercing: z.boolean(),
});

const aestheticsFieldsSchema = z.object({
  treatmentArea: z.string().trim().min(1, "Indica qué quieres hacer").max(80),
  lookNotes: optionalText(500),
  isFirstVisit: z.boolean(),
});

const photoFieldsSchema = z.object({});

const trainingFieldsSchema = z.object({
  goal: z.string().trim().min(1, "Indica el objetivo").max(120),
  level: z.string().trim().min(1, "Indica el nivel").max(80),
  isFirstSession: z.boolean(),
});

const detailingFieldsSchema = z.object({
  vehicle: z.string().trim().min(1, "Indica el vehículo").max(80),
  vehicleSize: z.string().trim().min(1, "Indica el tamaño").max(40),
  workArea: z.string().trim().min(1, "Indica el trabajo").max(80),
  isFirstVisit: z.boolean(),
});

const educationFieldsSchema = z.object({
  studentName: z.string().trim().min(1, "Indica el alumno").max(80),
  level: z.string().trim().min(1, "Indica el nivel").max(80),
  subject: z.string().trim().min(1, "Indica la materia").max(80),
  groupSize: z.number().int().min(1).max(40).optional(),
  materials: optionalText(500),
});

const salonFieldsSchema = z.object({
  hairLength: z.string().trim().min(1, "Indica el largo del pelo").max(40),
  hairType: z.string().trim().min(1, "Indica el tipo de pelo").max(40),
  colorNotes: optionalText(500),
  isFirstVisit: z.boolean(),
});

const customFieldSchemas = {
  AESTHETICS: aestheticsFieldsSchema,
  BARBER: salonFieldsSchema,
  TATTOO: tattooFieldsSchema,
  PHOTO: photoFieldsSchema,
  TRAINING: trainingFieldsSchema,
  DETAILING: detailingFieldsSchema,
  PET: petFieldsSchema,
  EDUCATION: educationFieldsSchema,
  SALON: salonFieldsSchema,
} as const;

export function parseCustomFields(niche: NicheName, input: unknown): Record<string, unknown> {
  const parsed = customFieldSchemas[niche].parse(input);
  return JSON.parse(JSON.stringify(parsed)) as Record<string, unknown>;
}

export const createTenantSchema = z
  .object({
    name: z.string().trim().min(2, "El nombre es demasiado corto").max(80),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Usa minúsculas, números y guiones")
      .max(48),
    niche: z.enum(NICHES),
    logoUrl: optionalUrl,
    primaryColor: hexColor,
    secondaryColor: hexColor,
    accentColor: hexColor,
  })
  .superRefine((value, ctx) => {
    if (
      ["dashboard", "api", "success", "t", "logo", "login", "register", "super-admin", "espacios", "explorar", "aviso-legal", "privacidad", "cookies", "condiciones", "encargado", "cita", "cuenta"].includes(
        value.slug,
      )
    ) {
      ctx.addIssue({ code: "custom", path: ["slug"], message: "Esa dirección está reservada" });
    }
  });

const reservedSlug = (slug: string) =>
  ["dashboard", "api", "success", "t", "logo", "login", "register", "super-admin", "espacios", "explorar", "aviso-legal", "privacidad", "cookies", "condiciones", "encargado", "cita", "cuenta"].includes(slug);

export const adminCreateClientSchema = z.object({
  name: z.string().trim().min(2, "Escribe el nombre").max(80),
  email: z.string().trim().toLowerCase().email("El email no es válido"),
  password: z.string().min(8, "La contraseña necesita al menos 8 caracteres").max(200),
});

export const adminUpdateClientSchema = z.object({
  name: z.string().trim().min(2, "Escribe el nombre").max(80),
  email: z.string().trim().toLowerCase().email("El email no es válido"),
  password: z.union([z.string().min(8, "La contraseña necesita al menos 8 caracteres").max(200), z.literal("")]).optional(),
});

export const adminClientBookingSchema = z.object({
  customerName: z.string().trim().min(2, "Escribe el nombre").max(80),
  customerPhone: z.string().trim().max(30).optional(),
  notes: z.string().trim().max(4000).optional(),
  status: z.enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED", "NO_SHOW"]),
  depositStatus: z.enum(["NOT_REQUIRED", "PENDING", "PAID", "REFUNDED", "FAILED"]),
  depositCents: z.number().int().min(0).max(1_000_000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha tiene que ser YYYY-MM-DD"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Usa una hora HH:MM"),
  customFields: z.record(z.string(), z.union([z.string().max(800), z.boolean()])),
});

export const clientRegisterSchema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre").max(80),
  email: z.string().trim().toLowerCase().email("El email no es válido"),
  password: z.string().min(8, "La contraseña necesita al menos 8 caracteres").max(200),
  claimToken: z.string().trim().min(8).max(80).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("El email no es válido"),
  password: z.string().min(1, "Escribe la contraseña").max(200),
  next: z.string().max(200).optional(),
  entrada: z.enum(["cliente", "empresa"]).optional(),
});

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Usa una hora HH:MM");

const civilDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha tiene que ser YYYY-MM-DD");

export const openingHoursSchema = z
  .object({
    days: z
      .array(
        z.object({
          dayOfWeek: z.number().int().min(0).max(6),
          startTime: clockTime,
          endTime: clockTime,
        }),
      )
      .max(21),
  })
  .superRefine((value, ctx) => {
    const names = ["el domingo", "el lunes", "el martes", "el miércoles", "el jueves", "el viernes", "el sábado"];
    const byDay = new Map<number, Array<{ startTime: string; endTime: string }>>();
    for (const day of value.days) {
      if (day.startTime >= day.endTime) {
        ctx.addIssue({ code: "custom", message: "La hora de fin tiene que ser posterior a la de inicio" });
      }
      const ranges = byDay.get(day.dayOfWeek) ?? [];
      ranges.push(day);
      byDay.set(day.dayOfWeek, ranges);
    }
    for (const [dayOfWeek, ranges] of byDay) {
      if (ranges.length > 3) {
        ctx.addIssue({ code: "custom", message: `En ${names[dayOfWeek]} caben como máximo 3 tramos` });
      }
      const sorted = [...ranges].sort((left, right) => left.startTime.localeCompare(right.startTime));
      for (let index = 1; index < sorted.length; index += 1) {
        if (sorted[index].startTime < sorted[index - 1].endTime) {
          ctx.addIssue({ code: "custom", message: `En ${names[dayOfWeek]} hay tramos que se solapan` });
          break;
        }
      }
    }
  });

export const registerSchema = z
  .object({
    ownerName: z.string().trim().min(2, "El nombre es demasiado corto").max(80),
    email: z.string().trim().toLowerCase().email("El email no es válido"),
    password: z.string().min(8, "La contraseña necesita al menos 8 caracteres").max(200),
    name: z.string().trim().min(2, "El nombre del negocio es demasiado corto").max(80),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Usa minúsculas, números y guiones")
      .max(48),
    niche: z.enum(PUBLIC_NICHES),
    plan: z.enum(PLAN_KEYS),
    hours: openingHoursSchema,
  })
  .superRefine((value, ctx) => {
    if (reservedSlug(value.slug)) {
      ctx.addIssue({ code: "custom", path: ["slug"], message: "Esa dirección está reservada" });
    }
  });

const optionalLogo = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .optional()
  .transform((value) => (value ? value : null))
  .superRefine((value, ctx) => {
    if (!value) return;
    try {
      const url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        ctx.addIssue({ code: "custom", message: "La URL debe usar http o https" });
      }
    } catch {
      ctx.addIssue({ code: "custom", message: "URL no válida" });
    }
  });

export const adminCreateTenantSchema = z
  .object({
    ownerName: z.string().trim().min(2, "El nombre es demasiado corto").max(80),
    email: z.string().trim().toLowerCase().email("El email no es válido"),
    password: z.string().min(8, "La contraseña necesita al menos 8 caracteres").max(200),
    name: z.string().trim().min(2, "El nombre del negocio es demasiado corto").max(80),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Usa minúsculas, números y guiones")
      .max(48),
    niche: z.enum(PUBLIC_NICHES),
    plan: z.enum(PLAN_KEYS),
    hours: openingHoursSchema,
    depositsEnabled: z.boolean(),
    subscriptionStatus: z.enum(["ACTIVE", "TRIALING"]),
    trialEndsAt: z.string().datetime().nullable(),
  })
  .superRefine((value, ctx) => {
    if (reservedSlug(value.slug)) {
      ctx.addIssue({ code: "custom", path: ["slug"], message: "Esa dirección está reservada" });
    }
    if (value.subscriptionStatus === "TRIALING" && !value.trialEndsAt) {
      ctx.addIssue({ code: "custom", path: ["trialEndsAt"], message: "Indica cuándo termina la prueba" });
    }
  });

export const adminUpdateTenantSchema = z
  .object({
    name: z.string().trim().min(2, "El nombre del negocio es demasiado corto").max(80),
    niche: z.enum(NICHES),
    depositsEnabled: z.boolean(),
    logoUrl: optionalLogo,
    primaryColor: hexColor,
    secondaryColor: hexColor,
    accentColor: hexColor,
    maxServices: z.number().int().min(1).max(500),
    maxBookingsPerMonth: z.number().int().min(1).max(100_000),
    subscriptionStatus: z.enum(SUBSCRIPTION_STATUSES),
    trialEndsAt: z.string().datetime().nullable(),
    ownerName: z.string().trim().min(2, "El nombre es demasiado corto").max(80),
    ownerEmail: z.string().trim().toLowerCase().email("El email no es válido"),
    ownerPassword: z.string().max(200).optional(),
    planKey: z.enum(PLAN_KEYS),
  })
  .superRefine((value, ctx) => {
    const password = value.ownerPassword?.trim() ?? "";
    if (password && password.length < 8) {
      ctx.addIssue({ code: "custom", path: ["ownerPassword"], message: "La contraseña necesita al menos 8 caracteres" });
    }
    if (value.subscriptionStatus === "TRIALING" && !value.trialEndsAt) {
      ctx.addIssue({ code: "custom", path: ["trialEndsAt"], message: "Indica cuándo termina la prueba" });
    }
  });

export const adminDeleteTenantSchema = z.object({
  confirmSlug: z.string().trim().min(1),
});

export const createServiceSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    description: optionalText(500),
    durationMinutes: z.number().int().min(5).max(480),
    durationMode: z.enum(["FIXED", "RANGE"]).optional().default("FIXED"),
    durationMinMinutes: z.number().int().min(5).max(480).nullable().optional(),
    durationMaxMinutes: z.number().int().min(5).max(480).nullable().optional(),
    durationStepMinutes: z.number().int().min(5).max(240).nullable().optional(),
    priceCents: z.number().int().min(0).max(10_000_000),
    depositCents: z.number().int().min(0).max(10_000_000),
    currency: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z]{3}$/)
      .default("eur"),
    isActive: z.boolean().optional(),
  })
  .refine((value) => value.depositCents <= value.priceCents, {
    message: "El anticipo no puede superar el precio",
    path: ["depositCents"],
  })
  .superRefine((value, ctx) => {
    if (value.durationMode !== "RANGE") return;
    const min = value.durationMinMinutes;
    const max = value.durationMaxMinutes;
    const step = value.durationStepMinutes;
    if (min == null || max == null || step == null) {
      ctx.addIssue({ code: "custom", path: ["durationMinMinutes"], message: "Indica el mínimo, el máximo y el tramo" });
      return;
    }
    if (min > max) {
      ctx.addIssue({ code: "custom", path: ["durationMaxMinutes"], message: "El máximo tiene que ser mayor o igual que el mínimo" });
    }
    if ((max - min) % step !== 0) {
      ctx.addIssue({ code: "custom", path: ["durationStepMinutes"], message: "El máximo tiene que caer en un tramo" });
    }
  });

export const createBookingSchema = z.object({
  serviceId: z.string().trim().min(1),
  customerName: z.string().trim().min(2).max(80),
  customerEmail: z.string().trim().email("Email no válido").max(160),
  customerPhone: optionalText(30),
  startsAt: z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Fecha no válida"),
  durationMinutes: z.number().int().min(5).max(480).optional(),
  staffId: z.string().trim().min(1).optional(),
  customFields: z.unknown(),
  notes: optionalText(1000),
});

export const checkoutSchema = z.object({
  tenantId: z.string().trim().min(1),
  serviceId: z.string().trim().min(1),
  clientName: z.string().trim().min(2).max(80),
  clientEmail: z.string().trim().email("Email no válido").max(160),
  clientPhone: optionalText(30),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha tiene que ser YYYY-MM-DD"),
  timeSlot: clockTime,
  durationMinutes: z.number().int().min(5).max(480).optional(),
  staffId: z.string().trim().min(1).optional(),
  customFields: z.unknown(),
  notes: optionalText(1000),
});

export const reviewSchema = z.object({
  stars: z.number().int().min(1, "Elige de 1 a 5 estrellas").max(5, "Elige de 1 a 5 estrellas"),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(["CANCELLED", "COMPLETED", "NO_SHOW"]),
});

export const assignBookingStaffSchema = z.object({
  staffId: z.string().trim().min(1),
});

export const rescheduleBookingSchema = z.object({
  date: civilDate,
  time: clockTime,
});

export const updateBookingDetailsSchema = z.object({
  customerName: z.string().trim().min(2, "Escribe el nombre").max(80),
  customerPhone: optionalText(30),
  notes: optionalText(1000),
});

export const updateBookingPatchSchema = z.union([
  updateBookingStatusSchema,
  assignBookingStaffSchema,
  updateBookingDetailsSchema,
  rescheduleBookingSchema,
]);

export const walkInBookingSchema = z.object({
  serviceId: z.string().trim().min(1),
  customerName: z.string().trim().min(2, "Escribe el nombre").max(80),
  customerPhone: optionalText(30),
  date: civilDate,
  time: clockTime,
  durationMinutes: z.number().int().min(5).max(480).optional(),
  staffId: z.string().trim().min(1).optional(),
  notes: optionalText(1000),
});

export const tenantSettingsSchema = z
  .object({
    name: z.string().trim().min(2, "El nombre del negocio es demasiado corto").max(80),
    logoUrl: optionalLogo,
    address: z.string().trim().max(160, "La dirección es demasiado larga").optional(),
    headerText: z.string().trim().max(400, "El texto de la cabecera es demasiado largo"),
    googleMapsUrl: z
      .string()
      .trim()
      .max(500, "El enlace de Google es demasiado largo")
      .optional()
      .superRefine((value, ctx) => {
        if (!value) return;
        if (!normalizeGoogleMapsUrl(value)) {
          ctx.addIssue({ code: "custom", message: "Pega un enlace https de Google Maps" });
        }
      }),
    primaryColor: hexColor,
    secondaryColor: hexColor,
    accentColor: hexColor,
    depositsEnabled: z.boolean(),
    listed: z.boolean(),
    minNoticeMinutes: z.number().int().min(0).max(10_080),
    bookingWindowDays: z.number().int().min(1).max(365),
    slotIntervalMinutes: z.number().int().min(5).max(240),
    breakMinutes: z.number().int().min(0).max(240),
    currentPassword: z.string().max(200).optional(),
    newPassword: z.string().max(200).optional(),
  })
  .superRefine((value, ctx) => {
    const next = value.newPassword?.trim() ?? "";
    if (!next) return;
    if (next.length < 8) {
      ctx.addIssue({ code: "custom", path: ["newPassword"], message: "La contraseña necesita al menos 8 caracteres" });
    }
    if (!(value.currentPassword?.trim())) {
      ctx.addIssue({ code: "custom", path: ["currentPassword"], message: "Escribe la contraseña actual" });
    }
  });

export const updateServiceSchema = createServiceSchema;

export const availabilitySchema = openingHoursSchema;

export const closureRangeSchema = z
  .object({
    from: civilDate,
    to: civilDate,
    kind: z.enum(["CLOSED", "VACATION"]),
    note: z.string().trim().max(160).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.from > value.to) {
      ctx.addIssue({ code: "custom", path: ["to"], message: "La fecha de fin tiene que ser el mismo día o posterior" });
    }
  });

export const deleteClosuresSchema = z.object({
  dates: z.array(civilDate).min(1).max(92),
});

export const timeBlockSchema = z
  .object({
    date: civilDate,
    startTime: clockTime,
    endTime: clockTime,
    note: z.string().trim().max(160).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.startTime >= value.endTime) {
      ctx.addIssue({ code: "custom", path: ["endTime"], message: "La hora de fin tiene que ser posterior a la de inicio" });
    }
  });

export const deleteTimeBlocksSchema = z.object({
  ids: z.array(z.string().trim().min(1).max(40)).min(1).max(40),
});

export const pageCustomizationSchema = z.object({
  businessName: z.string().trim().min(2, "Escribe el nombre del comercio").max(80),
  contactName: z.string().trim().min(2, "Escribe tu nombre").max(80),
  email: z.string().trim().toLowerCase().email("El email no es válido").max(160),
  phone: optionalText(30),
  pageAddress: optionalText(160),
  message: z.string().trim().min(10, "Cuéntanos qué quieres cambiar").max(2000),
  website: z.string().max(200).optional(),
});

export const holidayYearSchema = z.object({
  year: z.number().int().min(2024).max(2100),
});

export const weeklyPauseSchema = z
  .object({
    days: z.array(z.number().int().min(0).max(6)).min(1, "Elige al menos un día").max(7),
    startTime: clockTime,
    endTime: clockTime,
    note: z.string().trim().max(160).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.startTime >= value.endTime) {
      ctx.addIssue({ code: "custom", path: ["endTime"], message: "La hora de fin tiene que ser posterior a la de inicio" });
    }
    if (new Set(value.days).size !== value.days.length) {
      ctx.addIssue({ code: "custom", path: ["days"], message: "Ese día está repetido" });
    }
  });

export const cancelTokenSchema = z.string().trim().regex(/^[A-Za-z0-9_-]{8,80}$/, "El enlace no es válido");

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type AdminCreateClientInput = z.infer<typeof adminCreateClientSchema>;
export type AdminUpdateClientInput = z.infer<typeof adminUpdateClientSchema>;
export type AdminClientBookingInput = z.infer<typeof adminClientBookingSchema>;
export type ClientRegisterInput = z.infer<typeof clientRegisterSchema>;
export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type WalkInBookingInput = z.infer<typeof walkInBookingSchema>;
export type ReviewInput = z.infer<typeof reviewSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type AvailabilityInput = z.infer<typeof availabilitySchema>;
export type ClosureRangeInput = z.infer<typeof closureRangeSchema>;
export type DeleteClosuresInput = z.infer<typeof deleteClosuresSchema>;
export type TimeBlockInput = z.infer<typeof timeBlockSchema>;
export type DeleteTimeBlocksInput = z.infer<typeof deleteTimeBlocksSchema>;
export type AdminCreateTenantInput = z.infer<typeof adminCreateTenantSchema>;
export type AdminUpdateTenantInput = z.infer<typeof adminUpdateTenantSchema>;
export type TenantSettingsInput = z.infer<typeof tenantSettingsSchema>;

const staffHourSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: clockTime,
  endTime: clockTime,
});

export const staffSchema = z.object({
  name: z.string().trim().min(2, "Escribe el nombre").max(80),
  photoUrl: z.string().trim().max(500).optional(),
  serviceIds: z.array(z.string().trim().min(1)).min(1, "Elige al menos un servicio").max(40),
  hours: z.array(staffHourSchema).max(21),
  matchesVenue: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const teamSizeSchema = z.object({
  teamSize: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

export const staffAbsenceSchema = z.object({
  date: civilDate,
  startTime: clockTime.optional(),
  endTime: clockTime.optional(),
  note: optionalText(160),
});

export type StaffInput = z.infer<typeof staffSchema>;
export type TeamSizeInput = z.infer<typeof teamSizeSchema>;
export type StaffAbsenceInput = z.infer<typeof staffAbsenceSchema>;
