import type { NicheName } from "@/lib/types";

export type DemoService = {
  name: string;
  description: string;
  durationMinutes: number;
  priceCents: number;
  depositCents: number;
  currency: string;
};

export type DemoTenant = {
  slug: string;
  name: string;
  niche: NicheName;
  adminKey: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  services: readonly DemoService[];
};

export const DEMO_TENANTS: readonly DemoTenant[] = [
  {
    slug: "peludos",
    name: "Peludos",
    niche: "PET",
    adminKey: "peludos-dev-key",
    primaryColor: "#1F4D3A",
    secondaryColor: "#F4F7F2",
    accentColor: "#E38B29",
    services: [
      {
        name: "Consulta veterinaria",
        description: "Revisión general y consejo de cuidado.",
        durationMinutes: 30,
        priceCents: 3500,
        depositCents: 1000,
        currency: "eur",
      },
      {
        name: "Baño y corte",
        description: "Higiene completa según el pelaje.",
        durationMinutes: 60,
        priceCents: 4200,
        depositCents: 1500,
        currency: "eur",
      },
    ],
  },
  {
    slug: "tinta",
    name: "Tinta",
    niche: "TATTOO",
    adminKey: "tinta-dev-key",
    primaryColor: "#1C1917",
    secondaryColor: "#F6F1EA",
    accentColor: "#B4533A",
    services: [
      {
        name: "Sesión pequeña",
        description: "Pieza de hasta 8 cm.",
        durationMinutes: 90,
        priceCents: 9000,
        depositCents: 3000,
        currency: "eur",
      },
      {
        name: "Sesión media",
        description: "Desarrollo de un diseño a medida.",
        durationMinutes: 180,
        priceCents: 18000,
        depositCents: 6000,
        currency: "eur",
      },
    ],
  },
  {
    slug: "aula",
    name: "Aula Norte",
    niche: "EDUCATION",
    adminKey: "aula-dev-key",
    primaryColor: "#1E3A5F",
    secondaryColor: "#F3F6FB",
    accentColor: "#C9852A",
    services: [
      {
        name: "Clase individual",
        description: "Una hora de trabajo con el alumno.",
        durationMinutes: 60,
        priceCents: 2500,
        depositCents: 0,
        currency: "eur",
      },
      {
        name: "Taller grupal",
        description: "Sesión práctica en grupo reducido.",
        durationMinutes: 90,
        priceCents: 4000,
        depositCents: 1000,
        currency: "eur",
      },
    ],
  },
  {
    slug: "bruma",
    name: "Bruma",
    niche: "BARBER",
    adminKey: "bruma-dev-key",
    primaryColor: "#3B2A2F",
    secondaryColor: "#F7F1EA",
    accentColor: "#A65D46",
    services: [
      {
        name: "Corte y brushing",
        description: "Corte a medida y peinado.",
        durationMinutes: 45,
        priceCents: 3200,
        depositCents: 1000,
        currency: "eur",
      },
      {
        name: "Color completo",
        description: "Coloración de todo el cabello.",
        durationMinutes: 150,
        priceCents: 8500,
        depositCents: 3000,
        currency: "eur",
      },
    ],
  },
];
