import { z } from "zod";
import { NICHES, type NicheName } from "@/lib/types";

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
  PET: petFieldsSchema,
  TATTOO: tattooFieldsSchema,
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
      ["dashboard", "api", "success", "t", "logo", "login", "register", "super-admin", "espacios", "aviso-legal", "privacidad", "cookies"].includes(
        value.slug,
      )
    ) {
      ctx.addIssue({ code: "custom", path: ["slug"], message: "Esa dirección está reservada" });
    }
  });

const reservedSlug = (slug: string) =>
  ["dashboard", "api", "success", "t", "logo", "login", "register", "super-admin", "espacios", "aviso-legal", "privacidad", "cookies"].includes(slug);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("El email no es válido"),
  password: z.string().min(1, "Escribe la contraseña").max(200),
  next: z.string().max(200).optional(),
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
    niche: z.enum(NICHES),
  })
  .superRefine((value, ctx) => {
    if (reservedSlug(value.slug)) {
      ctx.addIssue({ code: "custom", path: ["slug"], message: "Esa dirección está reservada" });
    }
  });

export const createServiceSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    description: optionalText(500),
    durationMinutes: z.number().int().min(5).max(480),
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
  });

export const createBookingSchema = z.object({
  serviceId: z.string().trim().min(1),
  customerName: z.string().trim().min(2).max(80),
  customerEmail: z.string().trim().email("Email no válido").max(160),
  customerPhone: optionalText(30),
  startsAt: z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Fecha no válida"),
  customFields: z.unknown(),
  notes: optionalText(1000),
});

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Usa una hora HH:MM");

export const checkoutSchema = z.object({
  tenantId: z.string().trim().min(1),
  serviceId: z.string().trim().min(1),
  clientName: z.string().trim().min(2).max(80),
  clientEmail: z.string().trim().email("Email no válido").max(160),
  clientPhone: optionalText(30),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha tiene que ser YYYY-MM-DD"),
  timeSlot: clockTime,
  customFields: z.unknown(),
  notes: optionalText(1000),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(["CANCELLED", "COMPLETED"]),
});

export const updateServiceSchema = createServiceSchema;

export const availabilitySchema = z
  .object({
    days: z
      .array(
        z.object({
          dayOfWeek: z.number().int().min(0).max(6),
          startTime: clockTime,
          endTime: clockTime,
        }),
      )
      .max(7),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<number>();
    for (const day of value.days) {
      if (seen.has(day.dayOfWeek)) {
        ctx.addIssue({ code: "custom", message: "Hay un día repetido" });
      }
      seen.add(day.dayOfWeek);
      if (day.startTime >= day.endTime) {
        ctx.addIssue({ code: "custom", message: "La hora de fin tiene que ser posterior a la de inicio" });
      }
    }
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type AvailabilityInput = z.infer<typeof availabilitySchema>;
