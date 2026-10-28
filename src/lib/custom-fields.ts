import type { NicheName } from "@/lib/types";

export type FieldKind = "text" | "textarea" | "number" | "boolean" | "url";

export type FieldSpec = {
  name: string;
  label: string;
  kind: FieldKind;
  required: boolean;
};

const hairFields: readonly FieldSpec[] = [
  { name: "hairLength", label: "Largo del pelo", kind: "text", required: true },
  { name: "hairType", label: "Tipo de pelo", kind: "text", required: true },
  { name: "colorNotes", label: "Notas de color", kind: "textarea", required: false },
  { name: "isFirstVisit", label: "Primera visita", kind: "boolean", required: true },
];

export const NICHE_FIELDS: Record<NicheName, readonly FieldSpec[]> = {
  AESTHETICS: [
    { name: "treatmentArea", label: "Qué quieres hacer", kind: "text", required: true },
    { name: "lookNotes", label: "Cómo lo quieres", kind: "textarea", required: false },
    { name: "isFirstVisit", label: "Primera visita", kind: "boolean", required: true },
  ],
  BARBER: hairFields,
  TATTOO: [
    { name: "bodyPlacement", label: "Zona del cuerpo", kind: "text", required: true },
    { name: "sizeCm", label: "Tamaño (cm)", kind: "number", required: true },
    { name: "style", label: "Estilo", kind: "text", required: true },
    { name: "referenceImageUrl", label: "Imagen de referencia", kind: "url", required: false },
    { name: "isTouchUp", label: "Es un retoque", kind: "boolean", required: true },
    { name: "isPiercing", label: "Es un piercing", kind: "boolean", required: true },
  ],
  PHOTO: [
    { name: "sessionKind", label: "Tipo de sesión", kind: "text", required: true },
    { name: "peopleCount", label: "Personas", kind: "number", required: false },
    { name: "locationNotes", label: "Lugar", kind: "textarea", required: false },
    { name: "referenceImageUrl", label: "Referencia", kind: "url", required: false },
  ],
  TRAINING: [
    { name: "goal", label: "Objetivo", kind: "text", required: true },
    { name: "level", label: "Nivel", kind: "text", required: true },
    { name: "isFirstSession", label: "Primera sesión", kind: "boolean", required: true },
  ],
  DETAILING: [
    { name: "vehicle", label: "Vehículo", kind: "text", required: true },
    { name: "vehicleSize", label: "Tamaño", kind: "text", required: true },
    { name: "workArea", label: "Qué hay que hacer", kind: "text", required: true },
    { name: "isFirstVisit", label: "Primera visita", kind: "boolean", required: true },
  ],
  PET: [
    { name: "petName", label: "Nombre de la mascota", kind: "text", required: true },
    { name: "species", label: "Especie", kind: "text", required: true },
    { name: "breed", label: "Raza", kind: "text", required: false },
    { name: "weightKg", label: "Peso (kg)", kind: "number", required: false },
    { name: "behaviorNotes", label: "Notas de comportamiento", kind: "textarea", required: false },
  ],
  EDUCATION: [
    { name: "studentName", label: "Alumno", kind: "text", required: true },
    { name: "level", label: "Nivel", kind: "text", required: true },
    { name: "subject", label: "Materia", kind: "text", required: true },
    { name: "groupSize", label: "Tamaño del grupo", kind: "number", required: false },
    { name: "materials", label: "Materiales", kind: "textarea", required: false },
  ],
  SALON: hairFields,
};

export function emptyFieldValues(niche: NicheName): Record<string, string | boolean> {
  const values: Record<string, string | boolean> = {};
  for (const field of NICHE_FIELDS[niche]) {
    values[field.name] = field.kind === "boolean" ? false : "";
  }
  return values;
}

export function buildCustomFields(
  niche: NicheName,
  values: Record<string, string | boolean>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const field of NICHE_FIELDS[niche]) {
    const value = values[field.name];
    if (field.kind === "boolean") {
      result[field.name] = value === true;
      continue;
    }
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (!trimmed) continue;
    if (field.kind === "number") {
      result[field.name] = Number(trimmed.replace(",", "."));
      continue;
    }
    result[field.name] = trimmed;
  }
  return result;
}
